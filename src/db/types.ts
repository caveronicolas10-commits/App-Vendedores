export type Profile = {
  business_name: string;
  seller_name: string;
  phone: string;
  payment_alias: string;
  /** Data URI (data:image/jpeg;base64,...) para que viaje dentro del respaldo. */
  logo: string | null;
  primary_color: string;
  document_title: string;
  footer_text: string;
  /** Subtítulo bajo el nombre del negocio: "Servicio de transporte". */
  tagline: string;
  /** Recorridos que hace el negocio: "Buenos Aires – Salta – Jujuy". */
  routes: string;
};

export type Sex = 'F' | 'M' | 'X' | '';

export const SEX_LABELS: Record<Exclude<Sex, ''>, string> = {
  F: 'Femenino',
  M: 'Masculino',
  X: 'X',
};

/** Opciones para elegir el sexo en los formularios. */
export const SEX_OPTIONS = (Object.keys(SEX_LABELS) as Exclude<Sex, ''>[]).map((value) => ({
  value,
  label: SEX_LABELS[value],
}));

export type PaymentMethod = 'efectivo' | 'transferencia' | 'mercadopago';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  mercadopago: 'Mercado Pago',
};

/** Datos del pasajero tal como se escribieron en el boleto. */
export type Passenger = {
  last_name: string;
  first_name: string;
  dni: string;
  phone: string;
  nationality: string;
  sex: Sex;
};

export type TicketInput = Passenger & {
  departure_date: string; // YYYY-MM-DD
  departure_time: string; // HH:MM
  company: string;
  origin: string;
  destination: string;
  seat: string | null;
  price: number;
  notes: string;
};

export type Ticket = TicketInput & {
  id: number;
  number: number;
  client_id: number | null;
  created_at: string;
  updated_at: string;
  voided_at: string | null;
  /** Suma de pagos (calculada en la consulta). */
  paid: number;
};

export type Client = Passenger & {
  id: number;
  notes: string;
  created_at: string;
  updated_at: string;
  ticket_count: number;
};

export type Payment = {
  id: number;
  ticket_id: number;
  amount: number;
  paid_on: string;
  method: PaymentMethod;
  created_at: string;
};
