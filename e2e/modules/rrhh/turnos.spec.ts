import { Click, Enter, Ensure, Reload, containsText, isGone, isVisible } from '@screenplay';
import { Button, Cast, Confirmation, Drawer, Field, test, Link } from '@support';
import { anOffice, monday, plusDays } from './data';
import { Saved } from './questions';
import { ChooseValue, GoToHr } from './tasks';
import { Choice, PlanCell } from './ui';

const ShiftDrawer = Drawer('Turno');
const DayDrawer = Drawer('Día del cuadro');
const Rotation = Drawer('Rotación de turnos');

interface Roster {
  readonly people: { readonly employee_id: string; readonly days: { readonly date: string; readonly kind: string; readonly source: string; readonly note: string | null; readonly shift: { starts_at: string; ends_at: string } | null }[] }[];
}

/** Cómo quedó un día de una persona, según la API. */
const TheDay = (employeeId: string, date: string) =>
  Saved(`el cuadro del ${date}`, async (api) => {
    const roster = await api.get<Roster>('/roster', { from: date, to: date });
    const day = roster.people.find((p) => p.employee_id === employeeId)?.days[0];
    return day && { kind: day.kind, source: day.source, note: day.note, starts: day.shift?.starts_at ?? null };
  });

const TheShifts = Saved('los turnos', async (api) =>
  (await api.get<{ items: { name: string; code: string; starts_at: string; ends_at: string }[] }>('/shift-templates')).items.map((s) => `${s.code} ${s.name} ${s.starts_at}-${s.ends_at}`),
);

test.describe('RRHH · turnos y rotaciones', () => {
  test('crea un turno y lo edita', async ({ stage }) => {
    const office = await anOffice(stage);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('turnos'),
      Click.on(Button('Nuevo turno')),
      Enter.theValue('Madrugada').into(Field('Nombre').inside(ShiftDrawer)),
      Enter.theValue('MD').into(Field('Sigla').inside(ShiftDrawer)),
      Enter.theValue('04:00').into(Field('Entra').inside(ShiftDrawer)),
      Enter.theValue('12:00').into(Field('Sale').inside(ShiftDrawer)),
      Click.on(Button('Crear turno').inside(ShiftDrawer)),
      Ensure.that(ShiftDrawer, isGone()),
      Reload.thePage(),
      Click.on(Button('Editar Madrugada')),
      Enter.theValue('13:00').into(Field('Sale').inside(ShiftDrawer)),
      Click.on(Button('Guardar cambios').inside(ShiftDrawer)),
      Ensure.that(ShiftDrawer, isGone()),
      Ensure.eventually(TheShifts, (it) => it.toContain('MD Madrugada 04:00-13:00')),
    );
  });

  test('marca un día como descanso con nota y luego lo devuelve a su horario', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const day = plusDays(monday(1), 2);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('turnos', `&dia=${person.employeeId}%7C${monday(0)}`),
      Click.on(Button('Cancelar').inside(DayDrawer)),
      Click.on(Button('Semana siguiente')),
      Click.on(PlanCell(person.name, day)),
      Click.on(Choice('Descanso').inside(DayDrawer)),
      Enter.theValue('Repone el feriado').into(Field('Nota').inside(DayDrawer)),
      Click.on(Button('Guardar día').inside(DayDrawer)),
      Ensure.that(DayDrawer, isGone()),
      Ensure.eventually(TheDay(person.employeeId, day), (it) => it.toMatchObject({ kind: 'rest', note: 'Repone el feriado' })),
      Ensure.that(PlanCell(person.name, day), containsText('Descanso')),
      Click.on(PlanCell(person.name, day)),
      Click.on(Choice(/Su horario|Volver|rotación/).inside(DayDrawer)),
      Click.on(Button('Guardar día').inside(DayDrawer)),
      Ensure.eventually(TheDay(person.employeeId, day), (it) => it.toMatchObject({ kind: 'shift', starts: '07:00', note: null })),
    );
  });

  test('arma una rotación y el cuadro la repite', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const shift = await stage.apiOf(office.company.admin).post<{ id: string }>('/shift-templates', {
      name: 'Nocturno', code: 'N', starts_at: '22:00', ends_at: '06:00', color: 'night',
    });
    const start = monday(1);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('turnos'),
      Click.on(Button(`Rotación de ${person.name}`)),
      Enter.theValue(start).into(Field('Día 1 del ciclo').inside(Rotation)),
      ChooseValue(shift.id, Field('Turno del día 1').inside(Rotation)),
      Click.on(Button('Guardar rotación').inside(Rotation)),
      Ensure.that(Rotation, isGone()),
      Ensure.eventually(TheDay(person.employeeId, start), (it) => it.toMatchObject({ source: 'rotation', starts: '22:00' })),
    );
  });

  test('copia la semana anterior, con confirmación', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const source = monday(0);
    const target = monday(1);
    await stage.apiOf(office.company.admin).post('/roster/plan', { days: [{ employee_id: person.employeeId, date: source, kind: 'rest' }] });
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('turnos'),
      Click.on(Button('Semana siguiente')),
      Click.on(Button(/Copiar semana/)),
      Click.on(Button('Copiar semana').inside(Confirmation)),
      Ensure.eventually(TheDay(person.employeeId, target), (it) => it.toMatchObject({ kind: 'rest' })),
      Ensure.that(PlanCell(person.name, target), containsText('Descanso')),
    );
  });

  test('quien limpia no entra al cuadro de turnos del equipo', async ({ stage }) => {
    const maria = await stage.signedIn(Cast.maria);
    await maria.attemptsTo(
      GoToHr('turnos'),
      Ensure.theUrl(/\/inicio/),
      Click.on(Button('Abrir menú')),
      Ensure.that(Link('Mantenimiento').first(), isVisible()),
      Ensure.that(Link('RRHH'), isGone()),
    );
  });
});
