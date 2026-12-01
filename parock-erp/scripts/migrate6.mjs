// Migración 006: decimales en costo/precio, OC a proveedor con despacho, motivo e IVA. Idempotente.
import { neon } from '@neondatabase/serverless';
const sql = neon(process.env.DATABASE_URL);
for (const s of [
  `alter table products alter column cost type numeric(14,2)`,
  `alter table products alter column price type numeric(14,2)`,
  `alter table supplier_orders add column if not exists shipping numeric(14,2) not null default 0`,
  `alter table supplier_orders add column if not exists reason text`,
  `alter table supplier_orders add column if not exists vat boolean not null default true`
]) await sql(s);
console.log('Migración 006 OK');
