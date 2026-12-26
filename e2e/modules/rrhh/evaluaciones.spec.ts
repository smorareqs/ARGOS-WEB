import { Click, Enter, Ensure, Reload, containsText, hasCount, isGone, isVisible } from '@screenplay';
import { Button, Cast, Confirmation, Drawer, Field, Toast, dayFromToday, test, unique, Link } from '@support';
import { Office, anOffice } from './data';
import { Saved } from './questions';
import { ChooseValue, GoToHr } from './tasks';
import { Card, Choice, Question } from './ui';

const Editor = Drawer('Formato de evaluación');
const Form = Drawer('Evaluar');
const Result = Drawer('Evaluación');

interface Definition {
  readonly scale: { readonly points: number; readonly label: string }[];
  readonly sections: { readonly items: { readonly id: string; readonly label: string; readonly type: string; readonly required: boolean; readonly options?: string[] }[] }[];
}

interface Template {
  readonly id: string;
  readonly name: string;
  readonly definition: Definition;
}

const TheTemplates = Saved('los formatos guardados', async (api) =>
  (await api.get<{ items: Template[] }>('/evaluation-templates')).items.map((t) => t.name),
);

interface Evaluations {
  readonly items: { readonly id: string; readonly score: number; readonly max_score: number; readonly acknowledged_at: string | null }[];
}

const TheEvaluations = Saved('las evaluaciones guardadas', async (api) => (await api.get<Evaluations>('/evaluations')).items);

/** Un formato propio y corto: dos preguntas de 0 a 2 puntos. */
async function aTemplate(stage: import('@support').Stage, office: Office) {
  const name = unique('Orden del carrito');
  const made = await stage.apiOf(office.company.admin).post<{ id: string }>('/evaluation-templates', {
    name,
    definition: {
      scale: [{ points: 0, label: 'No cumple' }, { points: 2, label: 'Cumple' }],
      sections: [{ title: 'Carrito', items: [{ type: 'rating', label: 'Insumos completos', required: true }, { type: 'rating', label: 'Carrito limpio', required: true }] }],
      bands: [],
      share_with_employee: true,
    },
  });
  return { id: made.id, name };
}

test.describe('RRHH · evaluaciones', () => {
  test('agrega un formato desde las plantillas de ARGOS y lo edita', async ({ stage }) => {
    const office = await anOffice(stage);
    const catalog = await stage.apiOf(office.company.admin).get<{ items?: { key: string; name: string }[] } | { key: string; name: string }[]>('/evaluation-catalog');
    const first = (Array.isArray(catalog) ? catalog : catalog.items!)[0];
    const admin = await stage.signedIn(office.company.admin);
    const renamed = unique('Mi formato');
    await admin.attemptsTo(
      GoToHr('evaluaciones'),
      Click.on(Button('Ver las plantillas')),
      Click.on(Button('Agregar').inside(Card(first.name))),
      Ensure.that(Toast, containsText('ya está en tus formatos')),
      Ensure.that(Card(first.name), containsText('Ya la tienes')),
      Click.on(Button(`Editar ${first.name}`)),
      Enter.theValue(renamed).into(Field('Nombre').inside(Editor)),
      Click.on(Button('Guardar cambios').inside(Editor)),
      Ensure.that(Toast.withText('Formato guardado'), isVisible()),
      Reload.thePage(),
      Ensure.that(Button(`Editar ${renamed}`), isVisible()),
      Ensure.eventually(TheTemplates, (it) => it.toEqual([renamed])),
    );
  });

  test('evalúa a una persona y muestra su puntaje', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const template = await aTemplate(stage, office);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('evaluaciones'),
      Click.on(Button('Evaluar')),
      ChooseValue(person.employeeId, Field('Colaborador').inside(Form)),
      ChooseValue(template.id, Field('Formato').inside(Form)),
      Click.on(Choice(/^2/).inside(Question('Insumos completos'))),
      Click.on(Choice(/^0/).inside(Question('Carrito limpio'))),
      Click.on(Button('Guardar evaluación').inside(Form)),
      Ensure.that(Form, isGone()),
      Ensure.eventually(TheEvaluations, (it) => it.toMatchObject([{ score: 2, max_score: 4 }])),
      Reload.thePage(),
      Ensure.that(Button(new RegExp(person.name)).first(), isVisible()),
    );
  });

  test('no guarda una evaluación sin contestar lo obligatorio', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const template = await aTemplate(stage, office);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('evaluaciones', '&evaluar=1'),
      ChooseValue(person.employeeId, Field('Colaborador').inside(Form)),
      ChooseValue(template.id, Field('Formato').inside(Form)),
      Click.on(Button('Guardar evaluación').inside(Form)),
      Ensure.that(Form, containsText(/falta|contesta|responde/i)),
      Ensure.that(Form, isVisible()),
      Ensure.eventually(TheEvaluations, (it) => it.toEqual([])),
    );
  });

  test('ve el resultado, con el acuse de la persona, y ya no se puede cambiar', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const template = await aTemplate(stage, office);
    const api = stage.apiOf(office.company.admin);
    const read = await api.get<{ items: Template[] }>('/evaluation-templates');
    const items = read.items[0].definition.sections[0].items;
    const made = await api.post<{ id: string }>('/evaluations', {
      employee_id: person.employeeId, template_id: template.id, evaluated_on: dayFromToday(0),
      answers: items.map((i) => ({ item_id: i.id, value: 2 })),
    });
    await stage.apiOf(person.account).post(`/evaluations/${made.id}/acknowledge`, { note: 'Gracias' });
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('evaluaciones', `&evaluacion=${made.id}`),
      Ensure.that(Result, containsText(person.name)),
      Ensure.that(Result, containsText('Acuse el')),
      Ensure.that(Result, containsText('Gracias')),
      Ensure.that(Button('Corregir').inside(Result), isGone()),
    );
  });

  test('borra un formato propio, con confirmación', async ({ stage }) => {
    const office = await anOffice(stage, []);
    const template = await aTemplate(stage, office);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('evaluaciones', '&formatos=1'),
      Click.on(Button(`Borrar ${template.name}`)),
      Click.on(Button('Borrar formato').inside(Confirmation)),
      Ensure.that(Button(`Editar ${template.name}`), hasCount(0)),
      Ensure.eventually(TheTemplates, (it) => it.toEqual([])),
    );
  });

  test('quien limpia no entra a las evaluaciones', async ({ stage }) => {
    const maria = await stage.signedIn(Cast.maria);
    await maria.attemptsTo(
      GoToHr('evaluaciones'),
      Ensure.theUrl(/\/inicio/),
      Click.on(Button('Abrir menú')),
      Ensure.that(Link('Mantenimiento').first(), isVisible()),
      Ensure.that(Link('RRHH'), isGone()),
    );
  });
});
