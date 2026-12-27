import { Click, Ensure, containsText, isVisible } from '@screenplay';
import { Button, Field, Stage, dayFromToday, test, token, unique } from '@support';
import { Home, aHome, aStayLeavingToday } from './data';
import { ChooseValue, GoToItinerary } from './tasks';
import { Lane, QueueCard } from './ui';

test.describe('Itinerario · cola de hoy en orden de salida', () => {
  test('cada habitación entra a la cola cuando sale su huésped, en ese orden', async ({ stage }) => {
    const home = await aHome(stage);
    const second = await aSecondProperty(stage, home);
    // De noche: al pasar la hora de salida ARGOS la marca solo, y a esta hora aún no llega.
    await aStayLeavingToday(stage, home, 'Primero Pérez', '23:00');
    await aStayLeavingToday(stage, second, 'Segundo Sosa', '23:30');
    const admin = await stage.signedIn(home.company.admin);
    await stage.apiOf(home.company.admin).post('/tasks/generate-from-reservations', { from: dayFromToday(0), to: dayFromToday(0) });
    await admin.attemptsTo(
      GoToItinerary('?vista=hoy'),
      Ensure.that(Lane('Por salir'), containsText('Primero Pérez')),
      Ensure.that(Lane('Por salir'), containsText('Segundo Sosa')),
      // Sale antes quien tenía la hora más tarde: entra primero a la cola.
      Click.on(Button('Ya salió').inside(QueueCard('Segundo Sosa'))),
      Ensure.that(QueueCard('Segundo Sosa').inside(Lane('Listas para limpiar')), isVisible()),
      Click.on(Button('Ya salió').inside(QueueCard('Primero Pérez'))),
      Ensure.that(QueueCard('Primero Pérez').inside(Lane('Listas para limpiar')), isVisible()),
      Ensure.that(QueueCard('Segundo Sosa').inside(Lane('Listas para limpiar')), containsText('1')),
      Ensure.that(QueueCard('Primero Pérez').inside(Lane('Listas para limpiar')), containsText('2')),
    );
  });

  test('asigna desde la cola a quien va a limpiar', async ({ stage }) => {
    const home = await aHome(stage);
    await aStayLeavingToday(stage, home, 'Marta Cux', '11:00');
    await stage.apiOf(home.company.admin).post('/tasks/generate-from-reservations', { from: dayFromToday(0), to: dayFromToday(0) });
    // La generación puede dejarla ya asignada: se libera para asignarla desde la cola.
    const api = stage.apiOf(home.company.admin);
    const { items } = await api.get<{ items: { id: string; assignee_id: string | null }[] }>('/tasks', { property_id: home.property.id });
    for (const t of items.filter((x) => x.assignee_id)) await api.post(`/tasks/${t.id}/reschedule`, { assignee_id: null, reason: 'Prueba' });
    const admin = await stage.signedIn(home.company.admin);
    await admin.attemptsTo(
      GoToItinerary('?vista=hoy'),
      ChooseValue(home.cleaner.id, Field(`Asignar ${home.property.code}`)),
      Ensure.that(QueueCard('Marta Cux'), containsText(home.cleaner.name)),
    );
  });
});

/** Otra casa de la misma empresa. */
async function aSecondProperty(stage: Stage, home: Home): Promise<Home> {
  const code = `Q${token().slice(-6)}`.toUpperCase();
  const name = unique('Casa dos');
  const property = await stage.apiOf(home.company.admin).post<{ id: string }>('/properties', { code, name, type: 'house' });
  return { ...home, property: { id: property.id, code, name } };
}
