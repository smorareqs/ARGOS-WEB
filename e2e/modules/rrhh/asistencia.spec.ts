import { Click, Enter, Ensure, Reload, containsText, isGone, isVisible } from '@screenplay';
import { Button, Cast, Drawer, ErrorMessage, Field, Toast, test, Link } from '@support';
import { aRecentDay, anOffice } from './data';
import { TheAttendance } from './questions';
import { ChooseValue, GoToHr, PickReason } from './tasks';
import { DayHours } from './ui';

const Manual = Drawer('Marcaje manual');
const Punches = Drawer('Marcajes');

test.describe('RRHH · asistencia', () => {
  test('registra un marcaje manual con motivo y aparece en el mes del colaborador', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const day = aRecentDay();
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('asistencia'),
      Click.on(Button('Marcaje manual')),
      ChooseValue(person.employeeId, Field('Colaborador').inside(Manual)),
      Enter.theValue(day.date).into(Field('Día').inside(Manual)),
      Enter.theValue(day.in).into(Field('Entrada').inside(Manual)),
      Enter.theValue(day.out).into(Field('Salida').inside(Manual)),
      Click.on(Button('Registrar').inside(Manual)),
      PickReason('Sin señal en la propiedad', 'Guardar'),
      Ensure.that(Toast, containsText('Marcaje corregido')),
      Ensure.that(Manual, isGone()),
      Reload.thePage(),
      Ensure.that(DayHours(person.name, day.date), isVisible()),
      Ensure.eventually(TheAttendance(person.employeeId, day.date), (it) =>
        it.toEqual([{ minutes: day.in === '07:00' ? 480 : 1, reason: 'Sin señal en la propiedad' }]),
      ),
    );
  });

  test('no registra una salida anterior a la entrada', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const day = aRecentDay();
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('asistencia', '&manual=1'),
      ChooseValue(person.employeeId, Field('Colaborador').inside(Manual)),
      Enter.theValue(day.date).into(Field('Día').inside(Manual)),
      Enter.theValue('15:00').into(Field('Entrada').inside(Manual)),
      Enter.theValue('07:00').into(Field('Salida').inside(Manual)),
      Click.on(Button('Registrar').inside(Manual)),
      Ensure.that(ErrorMessage.inside(Manual), containsText('Debe ser después de la entrada.')),
      Ensure.eventually(TheAttendance(person.employeeId, day.date), (it) => it.toEqual([])),
    );
  });

  test('corrige la hora de salida de un día que ya tiene entrada y salida', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const day = aRecentDay();
    const at = (hhmm: string) => new Date(`${day.date}T${hhmm}:00-06:00`).toISOString();
    await stage.apiOf(office.company.admin).post('/attendance', {
      employee_id: person.employeeId, clock_in_at: at(day.in), clock_out_at: at(day.out), edit_reason: 'Carga inicial',
    });
    const admin = await stage.signedIn(office.company.admin, { timezoneId: 'America/Guatemala' });
    const newOut = day.in === '07:00' ? '16:00' : '00:03';
    await admin.attemptsTo(
      GoToHr('asistencia'),
      Click.on(DayHours(person.name, day.date)),
      Enter.theValue(day.in).into(Field('Entrada').inside(Punches)),
      Enter.theValue(newOut).into(Field('Salida').inside(Punches)),
      Click.on(Button('Guardar corrección').inside(Punches)),
      PickReason('Olvidó marcar la salida', 'Guardar'),
      Ensure.that(Toast, containsText('Marcaje corregido')),
      Ensure.eventually(TheAttendance(person.employeeId, day.date), (it) =>
        it.toEqual([{ minutes: day.in === '07:00' ? 540 : 2, reason: 'Olvidó marcar la salida' }]),
      ),
    );
  });

  test('quien limpia no entra a la asistencia del equipo', async ({ stage }) => {
    const maria = await stage.signedIn(Cast.maria);
    await maria.attemptsTo(
      GoToHr('asistencia'),
      Ensure.theUrl(/\/inicio/),
      Click.on(Button('Abrir menú')),
      Ensure.that(Link('Mantenimiento').first(), isVisible()),
      Ensure.that(Link('RRHH'), isGone()),
    );
  });
});
