import type { SQLiteDatabase } from 'expo-sqlite';

import { nowIso } from '@/lib/format';
import type { Profile } from './types';

export async function getProfile(db: SQLiteDatabase): Promise<Profile | null> {
  return db.getFirstAsync<Profile>(
    `SELECT business_name, seller_name, phone, payment_alias, logo, primary_color,
            document_title, footer_text, tagline, routes
       FROM profile WHERE id = 1`,
  );
}

export async function saveProfile(db: SQLiteDatabase, p: Profile): Promise<void> {
  await db.runAsync(
    `INSERT INTO profile (id, business_name, seller_name, phone, payment_alias, logo,
                          primary_color, document_title, footer_text, tagline, routes,
                          updated_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       business_name = excluded.business_name,
       seller_name = excluded.seller_name,
       phone = excluded.phone,
       payment_alias = excluded.payment_alias,
       logo = excluded.logo,
       primary_color = excluded.primary_color,
       document_title = excluded.document_title,
       footer_text = excluded.footer_text,
       tagline = excluded.tagline,
       routes = excluded.routes,
       updated_at = excluded.updated_at`,
    p.business_name,
    p.seller_name,
    p.phone,
    p.payment_alias,
    p.logo,
    p.primary_color,
    p.document_title,
    p.footer_text,
    p.tagline,
    p.routes,
    nowIso(),
  );
}
