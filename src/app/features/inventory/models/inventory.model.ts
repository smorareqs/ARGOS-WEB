import { tr } from '../../../core/i18n/i18n';

/** Contrato de inventario (fase02.md §4 · módulo `inventory`, lo sirve Persona B). */

export type ItemCategory = 'linens' | 'amenities' | 'cleaning' | 'kitchen' | 'keys';
export type MovementType = 'entry' | 'checkout' | 'return' | 'transfer' | 'adjustment' | 'consumption';
export type DiscrepancyStatus = 'open' | 'justified' | 'closed';
export type RestockStatus = 'pending' | 'approved' | 'rejected' | 'fulfilled';

const PLURAL: Readonly<Record<string, string>> = { unidad: 'unidades', galón: 'galones', par: 'pares' };
const SINGULAR: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(PLURAL).map(([a, b]) => [b, a]));

/** "1 rollo", "40 rollos": la unidad la escribe la empresa, en singular o en plural. Las abreviaturas quedan igual. */
export function unitOf(n: number, unit: string): string {
  if (n === 1) return SINGULAR[unit] ?? unit.replace(/([aeiouáéíóú])s$/, '$1');
  return PLURAL[unit] ?? unit.replace(/([aeiouáéíóú])$/, '$1s');
}

export interface Item {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly category: ItemCategory;
  readonly unit: string;
  readonly min: number;
  /** Existencia sumada de todas las bodegas. */
  readonly total: number;
}

export interface Warehouse {
  readonly id: string;
  readonly name: string;
}

export interface StockRow {
  readonly item_id: string;
  readonly warehouse_id: string;
  readonly qty: number;
}

export interface Movement {
  readonly id: string;
  readonly at: string;
  readonly type: MovementType;
  readonly item_id: string;
  readonly item_name: string;
  readonly qty: number;
  readonly warehouse: string;
  readonly person: string | null;
  readonly task_number: number | null;
  readonly note: string | null;
}

export interface Custody {
  readonly person_id: string;
  readonly person_name: string;
  readonly item_id: string;
  readonly item_name: string;
  readonly unit: string;
  readonly qty: number;
  readonly since: string;
}

export interface Discrepancy {
  readonly id: string;
  readonly status: DiscrepancyStatus;
  readonly person_name: string;
  readonly item_name: string;
  readonly expected: number;
  readonly returned: number;
  readonly task_number: number;
  readonly property_code: string;
  readonly at: string;
  readonly note: string | null;
}

export interface RestockRequest {
  readonly id: string;
  readonly status: RestockStatus;
  readonly person_name: string;
  readonly property_code: string;
  readonly items: readonly { readonly item_id: string; readonly item_name: string; readonly qty: number }[];
  readonly at: string;
  readonly note: string | null;
}

export interface InventorySnapshot {
  readonly items: readonly Item[];
  readonly warehouses: readonly Warehouse[];
  readonly stock: readonly StockRow[];
  readonly movements: readonly Movement[];
  readonly custody: readonly Custody[];
  readonly discrepancies: readonly Discrepancy[];
  readonly requests: readonly RestockRequest[];
}

export interface StockChange {
  readonly kind: 'entry' | 'adjustment' | 'transfer';
  readonly item_id: string;
  readonly warehouse_id: string;
  readonly to_warehouse_id?: string;
  /** Positivo; en ajustes puede ser negativo. */
  readonly qty: number;
  readonly note: string | null;
}

export interface ItemDraft {
  readonly sku: string;
  readonly name: string;
  readonly category: ItemCategory;
  readonly unit: string;
  readonly min: number;
}

export const CATEGORY_LABEL: Record<ItemCategory, string> = {
  linens: tr('Blancos'),
  amenities: tr('Amenidades'),
  cleaning: tr('Limpieza##artículos'),
  kitchen: tr('Cocina'),
  keys: tr('Llaves y controles'),
};

export const MOVEMENT_LABEL: Record<MovementType, string> = {
  entry: tr('Entrada##bodega'),
  checkout: tr('Entregado a alguien'),
  return: tr('Devolución'),
  transfer: tr('Traslado'),
  adjustment: tr('Ajuste'),
  consumption: tr('Consumo en tarea'),
};

/** Cuánto cambió la bodega: lo entregado y lo consumido sale; un traslado ni suma ni resta al total. */
export function stockDelta(m: Movement): number {
  return m.type === 'checkout' || m.type === 'consumption' ? -Math.abs(m.qty) : m.qty;
}

/** "Toalla de baño" → TOA-BAN; si ya existe, TOA-BAN2. */
export function suggestSku(name: string, taken: readonly string[]): string {
  const words = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter((w) => w.length > 2 || /\d/.test(w));
  const base = words.slice(0, 2).map((w) => w.slice(0, 3)).join('-');
  if (!base) return '';
  let code = base;
  for (let n = 2; taken.includes(code); n++) code = `${base}${n}`;
  return code;
}
