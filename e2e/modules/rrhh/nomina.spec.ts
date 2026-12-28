import { Click, Enter, Ensure, Reload, containsText, hasCount, isGone, isVisible } from '@screenplay';
import { Button, Cast, Confirmation, Drawer, ErrorMessage, Field, Option, Row, Tab, Text, Toast, dayFromToday, test, unique } from '@support';
import { Office, anOffice } from './data';
import { Saved, ThePeriod, ThePeriods } from './questions';
import { CorrectCell, Download, GoToHr } from './tasks';
import { PeriodRow } from './ui';

const NewPeriod = Drawer('Nuevo período');
const Line = Drawer('Línea de nómina');

/** Un período ya creado por la API, del mes pasado. */
async function aPeriod(stage: import('@support').Stage, office: Office) {
  const end = dayFromToday(-Number(dayFromToday(0).slice(8)));
  return stage.apiOf(office.company.admin).post<{ id: string; name: string }>('/payroll/periods', {
    kind: 'monthly', period_start: `${end.slice(0, 7)}-01`, period_end: end, name: unique('Planilla'),
  });
}

test.describe('RRHH · nómina', () => {
  test('crea un período desde el panel y queda en borrador', async ({ stage }) => {
    const office = await anOffice(stage, []);
    const admin = await stage.signedIn(office.company.admin);
    const name = unique('Quincena');
    await admin.attemptsTo(
      GoToHr('nomina'),
      Click.on(Button('Nuevo período')),
      Enter.theValue(name).into(Field('Nombre').inside(NewPeriod)),
      Click.on(Button('Crear período').inside(NewPeriod)),
      Ensure.that(Toast, containsText('Período creado')),
      Ensure.theUrl(/periodo=/),
      Reload.thePage(),
      Click.on(Button('Períodos')),
      Ensure.that(PeriodRow(name), containsText('Borrador')),
      Ensure.eventually(ThePeriods, (it) => it.toEqual([{ name, status: 'draft' }])),
    );
  });

  test('rechaza un período que se cruza con otro y deja corregir las fechas', async ({ stage }) => {
    const office = await anOffice(stage, []);
    const first = await aPeriod(stage, office);
    const lastMonthEnd = dayFromToday(-Number(dayFromToday(0).slice(8)));
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('nomina', '&nuevo=1'),
      Click.on(Option('Mes').inside(NewPeriod)),
      Enter.theValue(`${lastMonthEnd.slice(0, 7)}-01`).into(Field('Desde').inside(NewPeriod)),
      Enter.theValue(lastMonthEnd).into(Field('Hasta').inside(NewPeriod)),
      Click.on(Button('Crear período').inside(NewPeriod)),
      Ensure.that(ErrorMessage.inside(NewPeriod), containsText('se cruza')),
      Enter.theValue(dayFromToday(40)).into(Field('Desde').inside(NewPeriod)),
      Enter.theValue(dayFromToday(54)).into(Field('Hasta').inside(NewPeriod)),
      Click.on(Button('Crear período').inside(NewPeriod)),
      Ensure.that(Toast, containsText('Período creado')),
      Ensure.eventually(ThePeriods, (it) => it.toHaveLength(2)),
      Click.on(Button('Períodos')),
      Ensure.that(PeriodRow(first.name), isVisible()),
    );
  });

  test('si nadie tiene ficha laboral, dice qué falta y lleva a Colaboradores', async ({ stage }) => {
    const office = await anOffice(stage, []);
    const period = await aPeriod(stage, office);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('nomina', `&periodo=${period.id}`),
      Click.on(Button('Calcular')),
      Ensure.that(Text('Nadie tiene ficha laboral en estas fechas'), isVisible()),
      Click.on(Button('Ir a Colaboradores')),
      Ensure.theUrl(/\/colaboradores/),
    );
  });

  test('calcula, pasa a revisión, corrige una celda y guarda una nota en la línea', async ({ stage }) => {
    const office = await anOffice(stage, ['Lucía', 'Brenda']);
    const [lucia] = office.people;
    const period = await aPeriod(stage, office);
    const admin = await stage.signedIn(office.company.admin);
    const note = unique('Adelanto descontado');
    const lineOf = async () => {
      const read = await stage.apiOf(office.company.admin).get<{ entries: { full_name: string; overtime_amount: number; notes: string | null }[] }>(`/payroll/periods/${period.id}`);
      const line = read.entries.find((e) => e.full_name === lucia.name);
      return line && { extras: line.overtime_amount, note: line.notes };
    };
    await admin.attemptsTo(
      GoToHr('nomina', `&periodo=${period.id}`),
      Click.on(Button('Calcular')),
      Ensure.that(Toast, containsText('Nómina calculada')),
      Ensure.that(Row(lucia.name), containsText('3,500')),
      Click.on(Button('Pasar a revisión')),
      Ensure.that(Toast, containsText('Período en revisión')),
      CorrectCell(125, Field(`Extras de ${lucia.name}`)),
      Ensure.eventually(Saved('la línea guardada', lineOf), (it) => it.toEqual({ extras: 125, note: null })),
      Click.on(Text(lucia.name).inside(Row(lucia.name))),
      Ensure.that(Line, containsText('Correcciones')),
      Enter.theValue(note).into(Field('Nota de la línea').inside(Line)),
      Click.on(Button('Guardar nota').inside(Line)),
      Ensure.eventually(Saved('la línea guardada', lineOf), (it) => it.toEqual({ extras: 125, note })),
      Reload.thePage(),
      Ensure.that(Line, containsText('Q 125.00')),
      Ensure.that(Field('Nota de la línea').inside(Line), isVisible()),
    );
  });

  test('cierra el período y descarga el Excel y las boletas', async ({ stage }) => {
    const office = await anOffice(stage);
    const [lucia] = office.people;
    const period = await aPeriod(stage, office);
    const api = stage.apiOf(office.company.admin);
    await api.post(`/payroll/periods/${period.id}/compute`);
    await api.post(`/payroll/periods/${period.id}/review`);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('nomina', `&periodo=${period.id}`),
      Click.on(Button('Cerrar período')),
      Click.on(Button('Cerrar período').inside(Confirmation)),
      Ensure.that(Toast, containsText('Período cerrado')),
      Ensure.eventually(ThePeriod(() => period.id), (it) => it.toMatchObject({ status: 'closed' })),
      Reload.thePage(),
      Ensure.that(Row(lucia.name), isVisible()),
      Ensure.that(Field(`Extras de ${lucia.name}`), isGone()),
      Ensure.that(Button('Cerrar período'), isGone()),
      Download(Button('Excel'), 'xlsx'),
      Download(Button('Boletas'), 'pdf'),
      Click.on(Text(lucia.name).inside(Row(lucia.name))),
      Download(Button('Descargar boleta (PDF)').inside(Line), 'pdf'),
    );
  });

  test('borra un período en borrador, con confirmación', async ({ stage }) => {
    const office = await anOffice(stage, []);
    const period = await aPeriod(stage, office);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('nomina', `&periodo=${period.id}`),
      Click.on(Button('Borrar')),
      Click.on(Button('Borrar').inside(Confirmation)),
      Ensure.that(PeriodRow(period.name), hasCount(0)),
      Ensure.eventually(ThePeriods, (it) => it.toEqual([])),
    );
  });

  test('el supervisor no ve la pestaña de nómina', async ({ stage }) => {
    const jorge = await stage.signedIn(Cast.jorge);
    await jorge.attemptsTo(
      GoToHr('nomina'),
      Ensure.that(Tab('Solicitudes'), isVisible()),
      Ensure.that(Tab('Nómina'), isGone()),
      Ensure.that(Button('Nuevo período'), isGone()),
    );
  });
});
