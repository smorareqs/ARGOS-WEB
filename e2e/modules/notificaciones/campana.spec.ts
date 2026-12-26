import { expect } from '@playwright/test';
import { Ensure, Open, Press, Reload, containsText, hasCount, isGone, isVisible } from '@screenplay';
import { API_URL, Button, Stage, Tab, Drawer, dayFromToday, test, token, unique } from '@support';
import { Operation, anOperation, assignTask, assignTicket, staff, isRead, unreadCount, waitForNotice } from './data';
import { ControlTheClock, LetTimePass, MarkAllRead, OpenTray, Tap } from './tasks';
import { Bell, BellWithNews, Group, Notice, TaskSheet, TicketSheet, Tray, UnreadMarks } from './ui';

test.describe('La campana', () => {
  test('asignar una incidencia avisa a esa persona; al tocar el aviso la abre y queda leído', async ({ stage }) => {
    const op = await anOperation(stage);
    const tech = await staff(stage, op, 'maintenance');
    const title = unique('Fuga en el lavamanos');
    const ticketId = await assignTicket(stage, op, tech, title);
    const sent = await waitForNotice(stage, tech, 'ticket_assigned');

    const person = await stage.signedIn(tech);
    await person.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(BellWithNews, isVisible()),
      OpenTray(),
      Ensure.that(Group('Sin leer'), isVisible()),
      Ensure.that(Notice(title), containsText('Te asignaron una incidencia')),
      Ensure.that(Notice(title), containsText(op.property.code)),
      Tap(title),
      Ensure.theUrl(new RegExp(`/mantenimiento\\?ver=${ticketId}`)),
      Ensure.that(TicketSheet, containsText(title)),
      Ensure.that(Tray, isGone()),
      Ensure.eventually(isRead(stage, tech, sent.id), (it) => it.toBe(true)),
      Open.url('/inicio'),
      OpenTray(),
      Ensure.that(Group('Antes'), isVisible()),
      // Queda sin leer solo el de la tarea de mantenimiento que crea la asignación.
      Ensure.that(UnreadMarks, hasCount(1)),
      Ensure.that(Notice(title), isVisible()),
    );
  });

  test('con la página abierta, el aviso nuevo llega solo', async ({ stage }) => {
    const op = await anOperation(stage);
    const tech = await staff(stage, op, 'maintenance');
    const person = await stage.signedIn(tech);
    await person.attemptsTo(
      ControlTheClock(),
      Open.url('/inicio'),
      Ensure.that(Bell, isVisible()),
      OpenTray(),
      Ensure.that(Tray, containsText('Estás al día')),
      Press.key('Escape'),
    );
    const title = unique('Puerta trabada');
    await assignTicket(stage, op, tech, title);
    await waitForNotice(stage, tech, 'ticket_assigned');
    await person.attemptsTo(
      LetTimePass(61_000),
      Ensure.that(BellWithNews, isVisible()),
    );
  });

  for (const [days, when] of [[0, 'de hoy'], [8, 'de la semana que viene']] as const) {
    test(`el aviso de una tarea ${when} lleva a su ficha`, async ({ stage }) => {
      const op = await anOperation(stage);
      const keeper = await staff(stage, op, 'housekeeper');
      const taskId = await assignTask(stage, op, keeper, days);
      await waitForNotice(stage, keeper, 'task_assigned');
      const person = await stage.signedIn(keeper);
      await person.attemptsTo(
        Open.url('/inicio'),
        OpenTray(),
        Ensure.that(Notice('Nueva tarea'), containsText(op.property.code)),
        Tap('Nueva tarea'),
        Ensure.theUrl(new RegExp(`/itinerario\\?tarea=${taskId}`)),
        Ensure.that(TaskSheet, containsText(op.property.code)),
        Ensure.that(BellWithNews, isGone()),
      );
    });
  }

  test('quien es de limpieza toca el aviso de su tarea y la puede ver', async ({ stage }) => {
    const op = await anOperation(stage);
    const cleaner = await staff(stage, op, 'cleaner');
    await assignTask(stage, op, cleaner);
    await waitForNotice(stage, cleaner, 'task_assigned');
    const person = await stage.signedIn(cleaner);
    await person.attemptsTo(
      Open.url('/inicio'),
      OpenTray(),
      Tap('Nueva tarea'),
      Ensure.that(TaskSheet, containsText(op.property.code)),
    );
  });

  test('«Marcar todo leído» deja la campana sin pendientes, también al volver', async ({ stage }) => {
    const op = await anOperation(stage);
    const tech = await staff(stage, op, 'maintenance');
    await assignTicket(stage, op, tech, unique('Foco quemado'));
    await assignTicket(stage, op, tech, unique('Llave floja'));
    await expect.poll(async () => (await stage.apiOf(tech).get<{ unread: number }>('/notifications')).unread).toBe(4);
    const person = await stage.signedIn(tech);
    await person.attemptsTo(
      Open.url('/inicio'),
      OpenTray(),
      Ensure.that(UnreadMarks, hasCount(4)),
      MarkAllRead(),
      Ensure.that(UnreadMarks, hasCount(0)),
      Ensure.that(BellWithNews, isGone()),
      Ensure.eventually(unreadCount(stage, tech), (it) => it.toBe(0)),
      Reload.thePage(),
      OpenTray(),
      Ensure.that(Group('Antes'), isVisible()),
      Ensure.that(Button('Marcar todo leído'), isGone()),
    );
  });

  test('cada persona ve solo sus avisos y no puede marcar los ajenos', async ({ stage }) => {
    const op = await anOperation(stage);
    const tech = await staff(stage, op, 'maintenance');
    const other = await staff(stage, op, 'cleaner');
    const title = unique('Vidrio roto');
    await assignTicket(stage, op, tech, title);
    const notice = await waitForNotice(stage, tech, 'ticket_assigned');
    const person = await stage.signedIn(other);
    await person.attemptsTo(
      Open.url('/inicio'),
      OpenTray(),
      Ensure.that(Tray, containsText('Estás al día')),
      Ensure.that(Notice(title), isGone()),
    );
    await expect(stage.apiOf(other).post(`/notifications/${notice.id}/read`)).rejects.toMatchObject({ status: 404 });
  });

  test('a quien no puede ver el panel de alertas no se le ofrece', async ({ stage }) => {
    const op = await anOperation(stage);
    const cleaner = await staff(stage, op, 'cleaner');
    const person = await stage.signedIn(cleaner);
    await person.attemptsTo(
      Open.url('/inicio'),
      OpenTray(),
      Ensure.that(Tray, isVisible()),
      Ensure.that(Button('Ver panel de alertas'), isGone()),
    );
  });
});

test.describe('A dónde lleva cada aviso', () => {
  test('el de una reserva del sitio web abre esa reserva', async ({ stage }) => {
    const op = await anOperation(stage);
    const guest = `Visitante ${token()}`;
    const code = await bookFromTheWebsite(stage, op, guest);
    await waitForNotice(stage, op.admin, 'reservation_requested');
    const admin = await stage.signedIn(op.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      OpenTray(),
      Tap(guest),
      Ensure.theUrl(new RegExp(`/reservas.*${code}`)),
      Ensure.that(Drawer('Reserva'), containsText(guest)),
    );
  });

  test('el de una solicitud de reposición abre las solicitudes de inventario', async ({ stage }) => {
    const op = await anOperation(stage);
    const cleaner = await staff(stage, op, 'cleaner');
    const item = await stage.apiOf(op.admin).post<{ id: string }>('/inventory/items', {
      sku: `S${token()}`.toUpperCase(), name: unique('Jabon'), category: 'amenities', unit: 'unidad', min: 0,
    });
    await stage.apiOf(cleaner).post('/inventory/restock-requests', { items: [{ item_id: item.id, quantity: 3 }] });
    await waitForNotice(stage, op.admin, 'restock_requested');
    const admin = await stage.signedIn(op.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      OpenTray(),
      Tap('Solicitud de reposición'),
      Ensure.theUrl(/\/inventario/),
      Ensure.that(Tab('Reposición'), isSelected()),
    );
  });
});

const isSelected = () => ({
  description: 'está elegida',
  check: (l: import('@playwright/test').Locator) => expect(l).toHaveAttribute('aria-selected', 'true'),
});

/** Lo que hace el sitio web del cliente: reservar con una clave API. */
async function bookFromTheWebsite(stage: Stage, op: Operation, guest: string): Promise<string> {
  const { key } = await stage.apiOf(op.admin).post<{ key: string }>('/api-keys', { name: 'Sitio de pruebas' });
  const res = await fetch(`${API_URL}/public/reservations`, {
    method: 'POST',
    headers: { 'X-Api-Key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      property_code: op.property.code,
      check_in_date: dayFromToday(20),
      check_out_date: dayFromToday(23),
      guest: { full_name: guest, email: `v.${token()}@pruebas.gt` },
    }),
  });
  expect(res.status).toBe(201);
  return ((await res.json()) as { code: string }).code;
}
