import { expect } from '@playwright/test';
import { Click, Enter, Ensure, Reload, Upload, containsText, hasCount, isGone, isVisible } from '@screenplay';
import { Button, Cast, Drawer, ErrorMessage, Field, Option, aPdf, dayFromToday, test, unique, Link } from '@support';
import { anOffice } from './data';
import { Saved } from './questions';
import { ChooseValue, GoToHr } from './tasks';
import { Card, FileInput } from './ui';

const NewAction = Drawer('Nueva acción disciplinaria');

interface Actions {
  readonly items: { readonly description: string; readonly type: string; readonly acknowledged_at: string | null; readonly attachments: { name: string }[] }[];
}

const TheActions = Saved('las acciones guardadas', async (api) =>
  (await api.get<Actions>('/disciplinary', { limit: 200 })).items.map((a) => ({ description: a.description, type: a.type, attachments: a.attachments.map((f) => f.name) })),
);

test.describe('RRHH · disciplina', () => {
  test('registra una acción con su adjunto y queda esperando acuse', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const admin = await stage.signedIn(office.company.admin);
    const description = unique('Llegó una hora tarde sin avisar');
    await admin.attemptsTo(
      GoToHr('disciplina'),
      Click.on(Button('Nueva acción')),
      ChooseValue(person.employeeId, Field('Colaborador').inside(NewAction)),
      Enter.theValue(description).into(Field('Qué pasó').inside(NewAction)),
      Upload.file(aPdf('acta.pdf')).to(FileInput.inside(NewAction)),
      Click.on(Button('Registrar').inside(NewAction)),
      Ensure.that(NewAction, isGone()),
      Reload.thePage(),
      Ensure.that(Card(description), containsText('Esperando acuse')),
      Ensure.that(Card(description), containsText('acta.pdf')),
      Ensure.eventually(TheActions, (it) => it.toEqual([{ description, type: expect.any(String), attachments: ['acta.pdf'] }])),
    );
  });

  test('pide elegir a la persona y describir los hechos', async ({ stage }) => {
    const office = await anOffice(stage);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('disciplina', '&accion=1'),
      Enter.theValue('corto').into(Field('Qué pasó').inside(NewAction)),
      Click.on(Button('Registrar').inside(NewAction)),
      Ensure.that(ErrorMessage.withText('Elige a quién va.'), isVisible()),
      Ensure.that(ErrorMessage.withText('Describe los hechos'), isVisible()),
      Ensure.eventually(TheActions, (it) => it.toEqual([])),
    );
  });

  test('cuando la persona da su acuse, la ficha lo muestra y sale del filtro de pendientes', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const api = stage.apiOf(office.company.admin);
    const acked = unique('Dejó la puerta de la bodega abierta');
    const waiting = unique('No devolvió las llaves al salir');
    const draft = (description: string) => ({ employee_id: person.employeeId, type: 'verbal', occurred_on: dayFromToday(-1), description });
    const first = await api.post<{ id: string }>('/disciplinary', draft(acked));
    await api.post('/disciplinary', draft(waiting));
    await stage.apiOf(person.account).post(`/disciplinary/${first.id}/acknowledge`, { note: 'Enterada' });
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('disciplina'),
      Ensure.that(Card(acked), containsText('Acuse recibido')),
      Ensure.that(Card(acked), containsText('Enterada')),
      Ensure.that(Card(waiting), containsText('Esperando acuse')),
      Click.on(Option('Esperando acuse')),
      Ensure.that(Card(acked), hasCount(0)),
      Ensure.that(Card(waiting), isVisible()),
    );
  });

  test('quien limpia no entra a la disciplina del equipo', async ({ stage }) => {
    const maria = await stage.signedIn(Cast.maria);
    await maria.attemptsTo(
      GoToHr('disciplina'),
      Ensure.theUrl(/\/inicio/),
      Click.on(Button('Abrir menú')),
      Ensure.that(Link('Mantenimiento').first(), isVisible()),
      Ensure.that(Link('RRHH'), isGone()),
    );
  });
});
