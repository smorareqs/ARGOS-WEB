import { Account, NewCompany, Stage, token } from '@support';

export interface Item { readonly id: string; readonly sku: string; readonly name: string }
export interface Warehouse { readonly id: string; readonly name: string }

export interface Stockroom {
  readonly company: NewCompany;
  readonly central: Warehouse;
}

/** Empresa nueva con su bodega central: así las cuentas de arriba son exactas. */
export async function aStockroom(stage: Stage): Promise<Stockroom> {
  const company = await stage.newCompany();
  const central = await stage.apiOf(company.admin).post<Warehouse>('/inventory/warehouses', { name: 'Bodega central' });
  return { company, central };
}

export async function anItem(
  stage: Stage,
  room: Stockroom,
  given: { name: string; category?: string; min?: number; stock?: number },
): Promise<Item> {
  const api = stage.apiOf(room.company.admin);
  const item = await api.post<Item>('/inventory/items', {
    sku: `T-${token().slice(-8)}`.toUpperCase(),
    name: given.name,
    category: given.category ?? 'amenities',
    unit: 'unidades',
    min: given.min ?? 0,
  });
  if (given.stock) {
    await api.post('/inventory/movements', { kind: 'entry', item_id: item.id, warehouse_id: room.central.id, qty: given.stock, note: null });
  }
  return item;
}

export interface Snapshot {
  readonly items: readonly { id: string; name: string; sku: string; total: number }[];
  readonly stock: readonly { item_id: string; warehouse_id: string; qty: number }[];
  readonly custody: readonly { item_id: string; qty: number }[];
  readonly discrepancies: readonly { item_id: string; status: string; expected: number; returned: number; note: string | null }[];
  readonly requests: readonly { id: string; status: string; note: string | null }[];
  readonly movements: readonly { item_id: string; type: string; qty: number }[];
}

export const snapshotOf = (stage: Stage, admin: Account) => stage.apiOf(admin).get<Snapshot>('/inventory/overview');
