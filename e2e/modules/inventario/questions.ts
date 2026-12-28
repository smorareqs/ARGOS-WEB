import { CallTheApi, Question } from '@screenplay';
import { Item, Snapshot } from './data';

const overview = (actor: Parameters<Parameters<typeof Question.about>[1]>[0]) => CallTheApi.as(actor).get<Snapshot>('/inventory/overview');

/** Lo que quedó guardado, preguntado a la API con la cuenta de quien mira. */
export const TheStock = {
  of: (item: Item) =>
    Question.about(`la existencia de ${item.name}`, async (actor) => (await overview(actor)).items.find((i) => i.id === item.id)?.total),
  in: (item: Item, warehouseId: string) =>
    Question.about(`la existencia de ${item.name} en una bodega`, async (actor) =>
      (await overview(actor)).stock.find((s) => s.item_id === item.id && s.warehouse_id === warehouseId)?.qty ?? 0,
    ),
  inCustody: (item: Item) =>
    Question.about(`lo que hay en custodia de ${item.name}`, async (actor) =>
      (await overview(actor)).custody.filter((c) => c.item_id === item.id).reduce((a, c) => a + c.qty, 0),
    ),
};

export const TheDiscrepancy = {
  of: (item: Item) =>
    Question.about(`la diferencia de ${item.name}`, async (actor) => (await overview(actor)).discrepancies.find((d) => d.item_id === item.id)),
};

export const TheRequest = {
  status: (id: string) =>
    Question.about('el estado de la solicitud', async (actor) => (await overview(actor)).requests.find((r) => r.id === id)?.status),
};

export const TheWarehouses = Question.about('las bodegas según la API', async (actor) =>
  (await CallTheApi.as(actor).get<{ warehouses: { name: string }[] }>('/inventory/overview')).warehouses.map((w) => w.name).sort(),
);
