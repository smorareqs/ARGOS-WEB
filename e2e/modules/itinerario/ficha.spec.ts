import { CallTheApi, Click, Enter, Ensure, Question, Reload, containsText, hasCount, isGone } from '@screenplay';
import { Button, Cast, Field, Tab, Toast, dayFromToday, test, token } from '@support';
import { aFinishedTask, aHome, aTask, attachPhoto } from './data';
import { TheTask } from './questions';
import { GoToItinerary, PickReason, Sheet, ChooseValue } from './tasks';
import { Block, EvidencePhoto, StockPhotos } from './ui';

test.describe('Itinerario · ficha de la tarea', () => {
  test('desde la ficha reasigna y cambia el día, con motivo', async ({ stage }) => {
    const home = await aHome(stage);
    const task = await aTask(stage, home);
    const admin = await stage.signedIn(home.company.admin);
    await admin.attemptsTo(
      GoToItinerary(),
      Click.on(Block(home.property.name)),
      Ensure.theUrl(new RegExp(`tarea=${task.id}`)),
      ChooseValue(home.technician.id, Field('Asignado').inside(Sheet)),
      Enter.theValue(dayFromToday(1)).into(Field('Fecha').inside(Sheet)),
      Click.on(Button('Guardar cambio').inside(Sheet)),
      PickReason('Cambio de turno', 'Guardar cambio'),
      Ensure.that(Toast, containsText('actualizada')),
      Ensure.eventually(TheTask.plan(task.id), (it) => it.toEqual({ assignee: home.technician.id, date: dayFromToday(1) })),
      Reload.thePage(),
      Ensure.that(Sheet, containsText(home.technician.name)),
    );
  });

  test('cancela una tarea con su motivo', async ({ stage }) => {
    const home = await aHome(stage);
    const task = await aTask(stage, home);
    const admin = await stage.signedIn(home.company.admin);
    await admin.attemptsTo(
      GoToItinerary(`?tarea=${task.id}`),
      Click.on(Button('Cancelar tarea').inside(Sheet)),
      PickReason('Duplicada', 'Cancelar tarea'),
      Ensure.that(Toast, containsText('cancelada')),
      Ensure.eventually(TheTask.status(task.id), (it) => it.toBe('cancelled')),
      Ensure.that(Sheet, isGone()),
      Reload.thePage(),
      Ensure.that(Block(home.property.name), isGone()),
    );
  });

  test('valida una tarea terminada', async ({ stage }) => {
    const home = await aHome(stage);
    const task = await aFinishedTask(stage, home);
    const admin = await stage.signedIn(home.company.admin);
    await admin.attemptsTo(
      GoToItinerary(`?tarea=${task.id}`),
      Ensure.that(Sheet, containsText('Finalizada')),
      Click.on(Button('Validar').inside(Sheet)),
      Ensure.that(Toast, containsText('validada')),
      Ensure.eventually(TheTask.status(task.id), (it) => it.toBe('validated')),
      Ensure.that(Sheet, containsText('Validada')),
    );
  });

  test('devuelve una tarea terminada para que la corrijan', async ({ stage }) => {
    const home = await aHome(stage);
    const task = await aFinishedTask(stage, home);
    const admin = await stage.signedIn(home.company.admin);
    await admin.attemptsTo(
      GoToItinerary(`?tarea=${task.id}`),
      Click.on(Button('Devolver').inside(Sheet)),
      PickReason('Faltan fotos', 'Devolver'),
      Ensure.that(Toast, containsText('devuelta')),
      Ensure.eventually(TheTask.status(task.id), (it) => it.toBe('returned')),
      Click.on(Tab('Línea de tiempo').inside(Sheet)),
      Ensure.that(Sheet, containsText('Devuelta para corregir')),
    );
  });

  test('muestra el avance del checklist de una limpieza', async ({ stage }) => {
    const maria = await stage.apiOf(Cast.maria);
    const { task, first, total } = await aCleaningForMaria(stage);
    await maria.patch(`/tasks/${task}/checklist/${first.id}`, { is_done: true });
    const ana = await stage.signedIn(Cast.ana);
    await ana.attemptsTo(
      GoToItinerary(`?tarea=${task}`),
      Ensure.that(Sheet, containsText(`${Math.round(100 / total)}%`)),
      Ensure.that(Sheet, containsText(first.section)),
    );
  });

  test('las evidencias son las fotos que tomó el colaborador, no fotos de muestra', async ({ stage }) => {
    const { task, first } = await aCleaningForMaria(stage);
    await attachPhoto(stage, Cast.maria, first.id);
    const ana = await stage.signedIn(Cast.ana);
    await ana.attemptsTo(
      GoToItinerary(`?tarea=${task}`),
      Ensure.eventually(
        Question.about('las fotos guardadas en la tarea', async (actor) =>
          (await CallTheApi.as(actor).get<{ photos: number }>(`/tasks/${task}`)).photos,
        ),
        (it) => it.toBe(1),
      ),
      Click.on(Tab('Evidencias').inside(Sheet)),
      Ensure.that(EvidencePhoto('Antes').inside(Sheet), hasCount(1)),
      Ensure.eventually(
        Question.about('el ancho real de la foto', (actor) =>
          EvidencePhoto('Antes').inside(Sheet).resolveFor(actor).evaluate((img: HTMLImageElement) => img.naturalWidth),
        ),
        (it) => it.toBeGreaterThan(0),
      ),
      Ensure.that(StockPhotos.inside(Sheet), hasCount(0)),
    );
  });
});

interface Point {
  readonly id: string;
  readonly section: string;
}

/** Limpieza de hoy en TB-504 (checklist sembrado), asignada a María. */
async function aCleaningForMaria(stage: import('@support').Stage) {
  const ana = stage.apiOf(Cast.ana);
  const people = await ana.get<{ id: string; name: string }[]>('/tasks/assignables');
  const maria = people.find((p) => p.name.startsWith('María'))!;
  const properties = await ana.get<{ items: { id: string; code: string }[] }>('/properties', { limit: 200 });
  const property = properties.items.find((p) => p.code === 'TB-504')!;
  const start = `0${1 + (token().charCodeAt(0) % 8)}:00`;
  const created = await ana.post<{ id: string }>('/tasks', {
    type: 'checkout_cleaning', property_id: property.id, date: dayFromToday(0), start, end: '10:00',
    assignee_id: maria.id, priority: 'normal', notes: null,
  });
  await stage.apiOf(Cast.maria).post(`/tasks/${created.id}/start`, { lat: 14.6, lng: -90.5 });
  const detail = await ana.get<{ items?: Point[]; checklist_items?: Point[] }>(`/tasks/${created.id}`);
  const items = detail.checklist_items ?? detail.items ?? [];
  return { task: created.id, first: items[0], total: items.length };
}
