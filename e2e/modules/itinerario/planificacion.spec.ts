import { Choose, Click, Ensure, Reload, containsText, hasCount, isGone, isVisible } from '@screenplay';
import { Button, Cast, Confirmation, Drawer, ErrorMessage, Field, Heading, Option, Text, Toast, dayFromToday, test, unique } from '@support';
import { aHome, aStayLeavingToday, aTask } from './data';
import { TheTask, TheTasks } from './questions';
import { DragToCell, FillNewTask, Form, GoToItinerary, PickReason } from './tasks';
import { Block, Grid, Lane, RowHeader } from './ui';

test.describe('Itinerario · planificación de la semana', () => {
  test('la administradora ve la semana, cambia a la cola de hoy y la vista vive en la dirección', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    await ana.attemptsTo(
      GoToItinerary(),
      Ensure.that(Heading(/^Itinerario$/), isVisible()),
      Ensure.that(Button('Nueva tarea'), isVisible()),
      Click.on(Button('Semana siguiente')),
      Ensure.theUrl(/semana=\d{4}-\d{2}-\d{2}/),
      Click.on(Button('Esta semana')),
      Ensure.that(Button('Esta semana'), isGone()),
      Click.on(Option('Propiedades')),
      Ensure.theUrl(/por=propiedad/),
      Click.on(Option('Hoy')),
      Ensure.theUrl(/vista=hoy/),
      Ensure.that(Lane('Listas para limpiar'), isVisible()),
      Reload.thePage(),
      Ensure.that(Lane('Listas para limpiar'), isVisible()),
    );
  });

  test('crea una tarea con responsable y nota, y queda en el tablero', async ({ stage }) => {
    const home = await aHome(stage);
    const admin = await stage.signedIn(home.company.admin);
    const notes = unique('Revisar la bomba');
    await admin.attemptsTo(
      GoToItinerary(),
      Click.on(Button('Nueva tarea')),
      FillNewTask({ propertyId: home.property.id, start: '09:00', end: '10:30', assigneeId: home.technician.id, notes }),
      Click.on(Button('Crear tarea').inside(Form)),
      Ensure.that(Toast, containsText(`creada en ${home.property.code}`)),
      Ensure.that(Form, isGone()),
      Reload.thePage(),
      Ensure.that(Block(home.property.name, '09:00'), isVisible()),
      Ensure.eventually(TheTasks.ofProperty(home.property.id), (it) =>
        it.toEqual([{ type: 'maintenance', date: dayFromToday(0), start: '09:00', end: '10:30', assignee: home.technician.id, notes, priority: 'normal' }]),
      ),
    );
  });

  test('no crea una tarea sin propiedad ni con la hora final antes de la inicial', async ({ stage }) => {
    const home = await aHome(stage);
    const admin = await stage.signedIn(home.company.admin);
    await admin.attemptsTo(
      GoToItinerary(),
      Click.on(Button('Nueva tarea')),
      Click.on(Button('Crear tarea').inside(Form)),
      Ensure.that(ErrorMessage.inside(Form), containsText('Elige una propiedad.')),
      FillNewTask({ propertyId: home.property.id, start: '14:00', end: '13:00' }),
      Click.on(Button('Crear tarea').inside(Form)),
      Ensure.that(ErrorMessage.inside(Form), containsText('Debe ser después del inicio.')),
      Ensure.that(Form, isVisible()),
      Ensure.eventually(TheTasks.ofProperty(home.property.id), (it) => it.toEqual([])),
    );
  });

  test('filtra por tipo y el filtro vive en la dirección', async ({ stage }) => {
    const home = await aHome(stage);
    await aTask(stage, home, { type: 'maintenance', start: '08:00', end: '09:00' });
    await aTask(stage, home, { type: 'inspection', start: '15:00', end: '16:00' });
    const admin = await stage.signedIn(home.company.admin);
    await admin.attemptsTo(
      GoToItinerary(),
      Ensure.that(Block(home.property.name), hasCount(2)),
      Choose.option('Inspección').from(Field('Tipo')),
      Ensure.theUrl(/tipo=inspection/),
      Ensure.that(Block(home.property.name), hasCount(1)),
      Reload.thePage(),
      Ensure.that(Block(home.property.name, '15:00'), isVisible()),
      Ensure.that(Block(home.property.name, '08:00'), isGone()),
    );
  });

  test('arrastrar un bloque a otra persona pide motivo y lo reasigna', async ({ stage }) => {
    const home = await aHome(stage);
    const task = await aTask(stage, home, { type: 'maintenance' });
    const admin = await stage.signedIn(home.company.admin);
    const today = new Date(`${dayFromToday(0)}T12:00:00Z`);
    const weekday = (today.getUTCDay() + 6) % 7;
    await admin.attemptsTo(
      GoToItinerary(),
      Ensure.that(RowHeader(home.technician.name), isVisible()),
      DragToCell(Block(home.property.name), home.technician.name, weekday),
      Ensure.that(Confirmation, isVisible()),
      PickReason('Balancear carga', 'Mover tarea'),
      Ensure.eventually(TheTask.plan(task.id), (it) => it.toEqual({ assignee: home.technician.id, date: dayFromToday(0) })),
      Ensure.that(Toast, containsText('actualizada')),
    );
  });

  test('genera las limpiezas de salida desde las reservas, sin duplicarlas', async ({ stage }) => {
    const home = await aHome(stage);
    await aStayLeavingToday(stage, home, 'Rosa Ajú', '11:00');
    // Puede que la reserva ya traiga su limpieza; en ambos casos queda una sola.
    const admin = await stage.signedIn(home.company.admin);
    await admin.attemptsTo(
      GoToItinerary(),
      Click.on(Button('Generar desde reservas')),
      Ensure.that(Toast, containsText(/limpiezas? de salida|ya tienen su limpieza/)),
      Ensure.that(Block(home.property.name), hasCount(1)),
      Click.on(Button('Generar desde reservas')),
      Ensure.that(Toast.withText('ya tienen su limpieza'), isVisible()),
      Ensure.that(Block(home.property.name), hasCount(1)),
    );
  });

  test('quien limpia ve la semana del itinerario, sin botones para crear ni generar', async ({ stage }) => {
    const maria = await stage.signedIn(Cast.maria);
    await maria.attemptsTo(
      GoToItinerary(),
      Ensure.that(Grid, isVisible()),
      Ensure.that(Text('No pudimos cargar el itinerario'), isGone()),
      Ensure.that(Button('Nueva tarea'), isGone()),
      Ensure.that(Button('Generar desde reservas'), isGone()),
    );
  });

  test('sin permiso de crear tareas, la dirección no abre el formulario de tarea nueva', async ({ stage }) => {
    const maria = await stage.signedIn(Cast.maria);
    await maria.attemptsTo(
      GoToItinerary('?nueva=1'),
      Ensure.that(Heading(/^Itinerario$/), isVisible()),
      Ensure.that(Drawer('Nueva tarea'), isGone()),
    );
  });
});
