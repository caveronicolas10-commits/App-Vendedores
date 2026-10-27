import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { SQLiteDatabase } from 'expo-sqlite';

import { createBackup, parseBackup, restoreBackup } from '@/db/backup';
import { saveProfile } from '@/db/profile';
import { getSetting, setSetting, SETTINGS } from '@/db/settings';
import * as tickets from '@/db/tickets';
import type { Profile, TicketInput } from '@/db/types';
import {
  calendarDaysBetween,
  isDriveBackupDue,
  parseFrequency,
  shouldShowReminder,
  snoozeUntilTomorrow,
} from '@/lib/backup-schedule';
import { DRIVE_FOLDER_NAME, DriveClient, filesToPrune, multipartBody } from '@/lib/drive';
import {
  backupToDrive,
  checkReminder,
  downloadDriveBackup,
  getDriveState,
  listDriveBackups,
  markManualBackup,
  runAutoBackupIfDue,
  setDriveAccount,
  setDriveFrequency,
  snoozeReminder,
} from '@/lib/drive-backup';
import { FakeDrive } from './fake-drive';
import { createTestDb } from './sqlite';

/** Fecha local a mediodía (los cálculos de días usan la fecha del teléfono). */
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);

const PROFILE: Profile = {
  business_name: 'Camila Viajes',
  seller_name: 'Camila',
  phone: '1161060670',
  payment_alias: '',
  logo: null,
  primary_color: '#0066FF',
  document_title: 'Boleto',
  footer_text: '',
  tagline: '',
  routes: '',
};
const BASE: TicketInput = {
  last_name: 'Pérez',
  first_name: 'Juan',
  dni: '30123456',
  phone: '',
  nationality: 'Argentina',
  sex: 'M',
  departure_date: '2026-10-25',
  departure_time: '22:30',
  company: 'Flecha Bus',
  origin: 'Retiro',
  destination: 'Jujuy',
  seat: '',
  price: 45000,
  notes: '',
};

describe('cuándo toca el respaldo automático', () => {
  it('días de calendario, no horas', () => {
    assert.equal(
      calendarDaysBetween(at(2026, 10, 27, 23, 59).toISOString(), at(2026, 10, 28, 0, 1)),
      1,
    );
    assert.equal(
      calendarDaysBetween(at(2026, 10, 27, 0, 1).toISOString(), at(2026, 10, 27, 23, 59)),
      0,
    );
    assert.equal(calendarDaysBetween(at(2026, 10, 30).toISOString(), at(2026, 11, 2)), 3);
  });

  it('cada 1 día: la primera apertura de cada día', () => {
    const last = at(2026, 10, 27, 9).toISOString();
    assert.equal(isDriveBackupDue(null, 1, at(2026, 10, 27)), true);
    assert.equal(isDriveBackupDue(last, 1, at(2026, 10, 27, 22)), false);
    assert.equal(isDriveBackupDue(last, 1, at(2026, 10, 28, 7)), true);
  });

  it('cada 3 y cada 7 días', () => {
    const last = at(2026, 10, 27).toISOString();
    assert.equal(isDriveBackupDue(last, 3, at(2026, 10, 29)), false);
    assert.equal(isDriveBackupDue(last, 3, at(2026, 10, 30)), true);
    assert.equal(isDriveBackupDue(last, 7, at(2026, 11, 2)), false);
    assert.equal(isDriveBackupDue(last, 7, at(2026, 11, 3)), true);
  });

  it('frecuencia: solo 1, 3 o 7; cualquier otro valor vuelve a 1', () => {
    assert.equal(parseFrequency('3'), 3);
    assert.equal(parseFrequency('7'), 7);
    assert.equal(parseFrequency(null), 1);
    assert.equal(parseFrequency('5'), 1);
    assert.equal(parseFrequency('x'), 1);
  });
});

describe('recordatorio de respaldo (7 días)', () => {
  const s = (
    lastBackupAt: Date | null,
    firstOpenAt: Date | null,
    snoozedUntil: string | null = null,
  ) => ({
    lastBackupAt: lastBackupAt?.toISOString() ?? null,
    firstOpenAt: firstOpenAt?.toISOString() ?? null,
    snoozedUntil,
  });

  it('sin respaldo nunca: cuenta desde la primera apertura', () => {
    const first = at(2026, 10, 20);
    assert.equal(shouldShowReminder(s(null, first), at(2026, 10, 26)), false);
    assert.equal(shouldShowReminder(s(null, first), at(2026, 10, 27)), true);
  });

  it('cuenta desde el último respaldo, de cualquier tipo', () => {
    const first = at(2026, 1, 1);
    assert.equal(shouldShowReminder(s(at(2026, 10, 25), first), at(2026, 10, 31)), false);
    assert.equal(shouldShowReminder(s(at(2026, 10, 25), first), at(2026, 11, 1)), true);
  });

  it('"Recordarme mañana" lo oculta hasta el día siguiente y después vuelve', () => {
    const st = s(null, at(2026, 10, 1), snoozeUntilTomorrow(at(2026, 10, 27, 9)));
    assert.equal(shouldShowReminder(st, at(2026, 10, 27, 21)), false);
    assert.equal(shouldShowReminder(st, at(2026, 10, 28, 8)), true);
    assert.equal(shouldShowReminder(st, at(2026, 10, 30)), true);
  });

  it('mañana del último día del mes', () => {
    assert.equal(snoozeUntilTomorrow(at(2026, 10, 31, 23)), '2026-11-01');
    assert.equal(snoozeUntilTomorrow(at(2026, 12, 31)), '2027-01-01');
  });

  it('con la base: la primera apertura empieza a contar y un respaldo lo apaga', async () => {
    const db = await createTestDb();
    assert.equal(await checkReminder(db, at(2026, 10, 1)), false);
    assert.equal(await checkReminder(db, at(2026, 10, 8)), true);
    await snoozeReminder(db, at(2026, 10, 8));
    assert.equal(await checkReminder(db, at(2026, 10, 8, 20)), false);
    assert.equal(await checkReminder(db, at(2026, 10, 9)), true);
    await markManualBackup(db, at(2026, 10, 9));
    assert.equal(await checkReminder(db, at(2026, 10, 15)), false);
    assert.equal(await checkReminder(db, at(2026, 10, 16)), true);
  });
});

describe('cliente de Google Drive', () => {
  let fake: FakeDrive;
  let invalidated: string[];
  let client: DriveClient;
  beforeEach(() => {
    fake = new FakeDrive();
    invalidated = [];
    let n = 0;
    client = new DriveClient(
      {
        getAccessToken: async () => `token-${++n}`,
        invalidateToken: async (t) => {
          invalidated.push(t);
        },
      },
      fake.fetch,
    );
  });

  it('crea la carpeta "Mis Pasajeros" una sola vez y la reutiliza', async () => {
    const id = await client.ensureFolder(null);
    assert.equal(fake.folders().length, 1);
    assert.equal(fake.folders()[0].name, DRIVE_FOLDER_NAME);
    assert.equal(await client.ensureFolder(null), id);
    assert.equal(await client.ensureFolder(id), id);
    assert.equal(fake.folders().length, 1);
  });

  it('si borraron la carpeta guardada, crea otra', async () => {
    const id = await client.ensureFolder(null);
    fake.files.delete(id);
    const nuevo = await client.ensureFolder(id);
    assert.notEqual(nuevo, id);
    assert.equal(fake.folders().length, 1);
  });

  it('sube, lista (más nuevo primero), baja y borra', async () => {
    const folder = await client.ensureFolder(null);
    await client.upload(folder, 'a.json', '{"a":1}');
    const b = await client.upload(folder, 'b.json', '{"b":"ñandú"}');
    const list = await client.list(folder);
    assert.deepEqual(
      list.map((f) => f.name),
      ['b.json', 'a.json'],
    );
    assert.equal(await client.download(b.id), '{"b":"ñandú"}');
    await client.remove(b.id);
    assert.equal((await client.list(folder)).length, 1);
  });

  it('manda el token en cada pedido', async () => {
    await client.ensureFolder(null);
    assert.ok(fake.requests.every((r) => r.auth?.startsWith('Bearer token-')));
  });

  it('token vencido (401): lo descarta y reintenta una vez con uno nuevo', async () => {
    fake.failNext = ['401'];
    await client.ensureFolder(null);
    assert.deepEqual(invalidated, ['token-1']);
    assert.equal(fake.folders().length, 1);
  });

  it('error del servidor o de red: tira error', async () => {
    fake.failNext = ['500'];
    await assert.rejects(client.ensureFolder(null), /500/);
    fake.failNext = ['network'];
    await assert.rejects(client.ensureFolder(null), /Network/);
  });

  it('deja solo los 10 más nuevos', async () => {
    const folder = await client.ensureFolder(null);
    for (let i = 1; i <= 12; i++) await client.upload(folder, `r${i}.json`, '{}');
    assert.equal(await client.prune(folder, 10), 2);
    const names = (await client.list(folder)).map((f) => f.name);
    assert.equal(names.length, 10);
    assert.ok(!names.includes('r1.json') && !names.includes('r2.json'));
    assert.ok(names.includes('r12.json'));
  });

  it('cuerpo multipart y selección de viejos', () => {
    const body = multipartBody('XX', { name: 'a.json' }, '{"x":1}');
    assert.equal(
      body,
      '--XX\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{"name":"a.json"}\r\n--XX\r\nContent-Type: application/json\r\n\r\n{"x":1}\r\n--XX--',
    );
    const files = ['03', '01', '02'].map((d) => ({
      id: d,
      name: d,
      createdTime: `2026-10-${d}T00:00:00Z`,
    }));
    assert.deepEqual(
      filesToPrune(files, 2).map((f) => f.id),
      ['01'],
    );
  });
});

describe('respaldo automático a Drive', () => {
  let db: SQLiteDatabase;
  let fake: FakeDrive;
  let drive: DriveClient;
  beforeEach(async () => {
    db = await createTestDb();
    await saveProfile(db, PROFILE);
    await tickets.createTicket(db, BASE, [
      { amount: 15000, method: 'efectivo', paid_on: '2026-10-21' },
    ]);
    fake = new FakeDrive();
    drive = new DriveClient({ getAccessToken: async () => 't' }, fake.fetch);
  });

  it('sin Drive conectado no hace nada', async () => {
    assert.equal(await runAutoBackupIfDue(db, drive, at(2026, 10, 27)), 'skipped');
    assert.equal(await runAutoBackupIfDue(db, null, at(2026, 10, 27)), 'skipped');
    assert.equal(fake.requests.length, 0);
  });

  it('conectado: sube al abrir y no vuelve a subir el mismo día (cada 1 día)', async () => {
    await setDriveAccount(db, 'camila@gmail.com');
    assert.equal((await getDriveState(db)).frequencyDays, 1);
    assert.equal(await runAutoBackupIfDue(db, drive, at(2026, 10, 27, 8)), 'done');
    assert.equal(await runAutoBackupIfDue(db, drive, at(2026, 10, 27, 20)), 'skipped');
    assert.equal(await runAutoBackupIfDue(db, drive, at(2026, 10, 28, 8)), 'done');
    const folder = fake.folders()[0];
    assert.equal(fake.filesIn(folder.id).length, 2);
  });

  it('respeta la frecuencia elegida (cada 3 días)', async () => {
    await setDriveAccount(db, 'camila@gmail.com');
    await setDriveFrequency(db, 3);
    assert.equal(await runAutoBackupIfDue(db, drive, at(2026, 10, 27)), 'done');
    assert.equal(await runAutoBackupIfDue(db, drive, at(2026, 10, 29)), 'skipped');
    assert.equal(await runAutoBackupIfDue(db, drive, at(2026, 10, 30)), 'done');
  });

  it('el archivo subido es un respaldo completo que se restaura en otro teléfono', async () => {
    await setDriveAccount(db, 'camila@gmail.com');
    await backupToDrive(db, drive, at(2026, 10, 27, 19, 35));
    const [file] = await listDriveBackups(db, drive);
    assert.equal(file.name, 'respaldo-mis-pasajeros-2026-10-27-1935.json');
    const backup = await downloadDriveBackup(drive, file.id);
    const otro = await createTestDb();
    await restoreBackup(otro, backup);
    assert.deepEqual((await createBackup(otro)).tables, (await createBackup(db)).tables);
  });

  it('guarda solo los últimos 10 en Drive', async () => {
    await setDriveAccount(db, 'camila@gmail.com');
    for (let d = 1; d <= 13; d++) await backupToDrive(db, drive, at(2026, 10, d));
    const list = await listDriveBackups(db, drive);
    assert.equal(list.length, 10);
    assert.equal(list[0].name, 'respaldo-mis-pasajeros-2026-10-13-1200.json');
    assert.equal(list[9].name, 'respaldo-mis-pasajeros-2026-10-04-1200.json');
  });

  it('sin internet: guarda el error, no marca respaldo y reintenta en la próxima apertura', async () => {
    await setDriveAccount(db, 'camila@gmail.com');
    fake.failNext = ['network'];
    assert.equal(await runAutoBackupIfDue(db, drive, at(2026, 10, 27, 8)), 'failed');
    const state = await getDriveState(db);
    assert.equal(state.lastDriveBackupAt, null);
    assert.match(state.lastError!.message, /Network/);
    assert.equal(await getSetting(db, SETTINGS.lastBackupAt), null);

    assert.equal(await runAutoBackupIfDue(db, drive, at(2026, 10, 27, 9)), 'done');
    const after = await getDriveState(db);
    assert.equal(after.lastError, null);
    assert.ok(after.lastDriveBackupAt);
  });

  it('subir a Drive cuenta como respaldo para el recordatorio', async () => {
    await checkReminder(db, at(2026, 10, 1));
    await setDriveAccount(db, 'camila@gmail.com');
    await runAutoBackupIfDue(db, drive, at(2026, 10, 7));
    assert.equal(await checkReminder(db, at(2026, 10, 13)), false);
  });

  it('desconectar borra la cuenta y la carpeta guardada', async () => {
    await setDriveAccount(db, 'camila@gmail.com');
    await backupToDrive(db, drive, at(2026, 10, 27));
    await setDriveAccount(db, null);
    assert.equal((await getDriveState(db)).account, null);
    assert.equal(await getSetting(db, SETTINGS.driveFolderId), null);
    assert.equal(await runAutoBackupIfDue(db, drive, at(2026, 10, 30)), 'skipped');
  });
});

describe('la configuración del teléfono no viaja en el respaldo', () => {
  it('no se exporta y restaurar no la pisa', async () => {
    const a = await createTestDb();
    await saveProfile(a, PROFILE);
    await setDriveAccount(a, 'a@gmail.com');
    await markManualBackup(a, at(2026, 10, 1));
    const backup = await createBackup(a);
    assert.deepEqual(
      backup.tables.meta.map((m) => m.key),
      ['next_ticket_number'],
    );

    const b = await createTestDb();
    await setDriveAccount(b, 'b@gmail.com');
    await setSetting(b, SETTINGS.lastBackupAt, at(2026, 10, 20).toISOString());
    // Un archivo viejo o editado que trae configuración de otro teléfono: se ignora.
    backup.tables.meta.push({ key: 'drive_account', value: 'intruso@gmail.com' });
    await restoreBackup(b, parseBackup(JSON.stringify(backup)));
    assert.equal((await getDriveState(b)).account, 'b@gmail.com');
    assert.equal(await getSetting(b, SETTINGS.lastBackupAt), at(2026, 10, 20).toISOString());
  });
});
