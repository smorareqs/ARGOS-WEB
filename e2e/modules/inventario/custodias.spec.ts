import { Click, Ensure, Reload, containsText, isGone, isVisible } from '@screenplay';
import { Button, Confirmation, Text, Toast, test, unique } from '@support';
import { aStockroom, anItem } from './data';
import { TheDiscrepancy, TheRequest, TheStock } from './questions';
import { GoToInventory, PickReason } from './tasks';
import { Card, CustodyLine, PersonCard, Tile } from './ui';

test.describe('Inventario · custodias, diferencias y reposición', () => {
  test('recibe la devolución de lo que alguien tiene en custodia', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Llave'), category: 'keys', stock: 4 });
    const cleaner = await stage.newMember(room.company, 'cleaner', 'Custodia');
    await stage.apiOf(cleaner).post('/inventory/movements', { kind: 'checkout', item_id: item.id, warehouse_id: room.central.id, qty: 3 });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory('custodias'),
      Ensure.that(Tile('En custodia'), containsText('3')),
      Click.on(PersonCard(cleaner.name)),
      Ensure.theUrl(/persona=/),
      Ensure.that(CustodyLine(item.name), containsText('3')),
      Click.on(Button('Registrar devolución').inside(CustodyLine(item.name))),
      Click.on(Button('Registrar devolución').inside(Confirmation)),
      Ensure.that(Toast, containsText('volvieron a bodega')),
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(4)),
      Ensure.eventually(TheStock.inCustody(item), (it) => it.toBe(0)),
      Reload.thePage(),
      Ensure.that(Text('Nadie tiene artículos en custodia'), isVisible()),
    );
  });

  test('justifica y cierra la diferencia que dejó una tarea', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Toalla'), category: 'linens', stock: 10 });
    const worker = await stage.newMember(room.company, 'supervisor', 'Cierra');
    const admin = stage.apiOf(room.company.admin);
    const property = await admin.post<{ id: string }>('/properties', { code: 'INV-1', name: 'Casa de prueba', type: 'house' });
    const me = await admin.get<readonly { id: string; name: string }[]>('/tasks/assignables');
    const task = await admin.post<{ id: string }>('/tasks', {
      type: 'maintenance', property_id: property.id, date: new Date().toISOString().slice(0, 10), start: '08:00', end: '17:00',
      assignee_id: me.find((p) => p.name === worker.name)!.id,
    });
    const api = stage.apiOf(worker);
    await api.post('/inventory/movements', { kind: 'checkout', item_id: item.id, warehouse_id: room.central.id, qty: 5 });
    await api.post(`/tasks/${task.id}/start`, { lat: 14.6, lng: -90.5 });
    await api.post(`/tasks/${task.id}/complete`, { lat: 14.6, lng: -90.5, custody: [{ item_id: item.id, returned: 3, consumed: 0, kept: 0 }] });

    const boss = await stage.signedIn(room.company.admin);
    await boss.attemptsTo(
      GoToInventory('discrepancias'),
      Ensure.that(Tile('Discrepancias'), containsText('1')),
      Ensure.that(Card(item.name), containsText('Devolvió 3 de 5')),
      Ensure.that(Card(item.name), containsText('Abierta')),
      Click.on(Button('Justificar').inside(Card(item.name))),
      PickReason('Artículo dañado', 'Guardar justificación'),
      Ensure.that(Toast, containsText('Justificación guardada')),
      Ensure.that(Card(item.name), containsText('Justificada')),
      Click.on(Button('Cerrar').inside(Card(item.name))),
      Click.on(Button('Cerrar').inside(Confirmation)),
      Ensure.that(Card(item.name), containsText('Cerrada')),
      Ensure.eventually(TheDiscrepancy.of(item), (it) => it.toMatchObject({ status: 'closed', expected: 5, returned: 3, note: 'Artículo dañado' })),
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(8)),
    );
  });

  test('rechaza una solicitud de reposición con su motivo', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Papel'), stock: 20 });
    const cleaner = await stage.newMember(room.company, 'cleaner', 'Pide');
    const request = await stage.apiOf(cleaner).post<{ id: string }>('/inventory/restock-requests', { items: [{ item_id: item.id, quantity: 6 }] });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory('reposicion'),
      Ensure.that(Card(cleaner.name), containsText(item.name)),
      Click.on(Button('Rechazar').inside(Card(cleaner.name))),
      PickReason('Se surte en la próxima compra', 'Rechazar'),
      Ensure.that(Toast, containsText('Solicitud rechazada')),
      Ensure.that(Card(cleaner.name), containsText('Rechazada')),
      Ensure.that(Button('Aprobar').inside(Card(cleaner.name)), isGone()),
      Ensure.eventually(TheRequest.status(request.id), (it) => it.toBe('rejected')),
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(20)),
    );
  });

  test('aprueba y surte una reposición, y lo surtido sale de bodega', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Jabón'), stock: 20 });
    const cleaner = await stage.newMember(room.company, 'cleaner', 'Surte');
    const request = await stage.apiOf(cleaner).post<{ id: string }>('/inventory/restock-requests', { items: [{ item_id: item.id, quantity: 6 }] });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory('reposicion'),
      Click.on(Button('Aprobar').inside(Card(cleaner.name))),
      Ensure.that(Toast, containsText('Solicitud aprobada')),
      Click.on(Button('Marcar surtida').inside(Card(cleaner.name))),
      Ensure.that(Card(cleaner.name), containsText('Surtida')),
      Ensure.eventually(TheRequest.status(request.id), (it) => it.toBe('fulfilled')),
      // El aviso dice «salió de bodega»: la existencia tiene que bajar.
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(14)),
    );
  });
});
