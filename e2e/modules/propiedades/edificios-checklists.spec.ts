import { CallTheApi, Click, Ensure, Enter, Question, Reload, containsText, hasValue, isGone, isVisible } from '@screenplay';
import { Button, Confirmation, ErrorMessage, Field, Tab, Toast, test, unique } from '@support';
import { aCode, aCompany, createProperty, createTemplate } from './data';
import { TheProperty } from './questions';
import { Visit } from './tasks';
import { BuildingGroup, BuildingPanel, CreatePanel, Point, SectionName, TemplateCard, TemplatePanel, UnitTile } from './ui';

interface Template {
  readonly name: string;
  readonly items: readonly { section: string; text: string; requires_photo: boolean; requires_before_after: boolean }[];
}

const TheTemplate = (name: string) =>
  Question.about(`la plantilla «${name}» en la API`, async (actor) =>
    (await CallTheApi.as(actor).get<{ items: Template[] }>('/checklist-templates')).items.find((t) => t.name === name),
  );

test.describe('Propiedades: edificios y plantillas', () => {
  test('un edificio se crea, recibe una unidad y se edita', async ({ stage }) => {
    const { admin } = await aCompany(stage);
    const building = unique('Torre');
    const renamed = unique('Condominio');
    const code = aCode('TB');

    await admin.attemptsTo(
      Visit.properties(),
      Click.on(Button('Nuevo edificio')),
      Enter.theValue(building).into(Field('Nombre').inside(BuildingPanel)),
      Enter.theValue('Zona 14').into(Field('Zona').inside(BuildingPanel)),
      Click.on(Button('Crear edificio').inside(BuildingPanel)),
      Ensure.that(Toast, containsText(`Edificio ${building} creado.`)),
      Click.on(Button('Agregar la primera unidad').inside(BuildingGroup(building))),
      Enter.theValue(code).into(Field('Código').inside(CreatePanel)),
      Enter.theValue('Apto 101').into(Field('Nombre').inside(CreatePanel)),
      Click.on(Button('Crear propiedad').inside(CreatePanel)),
      Ensure.that(Toast.withText(`Propiedad ${code} creada.`), isVisible()),
      Reload.thePage(),
      Ensure.that(UnitTile(code).inside(BuildingGroup(building)), isVisible()),
      Click.on(Button(`Editar ${building}`)),
      Ensure.that(Field('Zona').inside(BuildingPanel), hasValue('Zona 14')),
      // Con unidades no se puede borrar: solo desactivar.
      Ensure.that(Button('Borrar edificio').inside(BuildingPanel), isGone()),
      Enter.theValue(renamed).into(Field('Nombre').inside(BuildingPanel)),
      Click.on(Button('Guardar cambios').inside(BuildingPanel)),
      Ensure.that(Toast.withText('Edificio actualizado.'), isVisible()),
      Reload.thePage(),
      Ensure.that(UnitTile(code).inside(BuildingGroup(renamed)), isVisible()),
      Ensure.eventually(TheProperty(code), (it) => it.toMatchObject({ name: 'Apto 101' })),
    );
  });

  test('un edificio sin nombre se rechaza con un mensaje en español', async ({ stage }) => {
    const { admin } = await aCompany(stage);

    await admin.attemptsTo(
      Visit.properties(),
      Click.on(Button('Nuevo edificio')),
      Click.on(Button('Crear edificio').inside(BuildingPanel)),
      Ensure.that(ErrorMessage.inside(BuildingPanel), containsText(/nombre|escribe/i)),
    );
  });

  test('un edificio vacío se puede borrar', async ({ stage }) => {
    const { admin, api } = await aCompany(stage);
    const name = unique('Vacío');
    await api.post('/buildings', { name });
    await createProperty(api, { code: aCode(), name: unique('Casa suelta') });

    await admin.attemptsTo(
      Visit.properties(),
      Click.on(Button(`Editar ${name}`)),
      Click.on(Button('Borrar edificio').inside(BuildingPanel)),
      Click.on(Button('Borrar edificio').inside(Confirmation)),
      Ensure.that(Toast, containsText('Edificio borrado.')),
      Reload.thePage(),
      Ensure.that(BuildingGroup('Casas y unidades sueltas'), isVisible()),
      Ensure.that(BuildingGroup(name), isGone()),
    );
  });

  test('una plantilla de checklist se crea en el editor, se valida y se edita', async ({ stage }) => {
    const { admin } = await aCompany(stage);
    const name = unique('Entre huéspedes');

    await admin.attemptsTo(
      Visit.properties(),
      Click.on(Tab('Checklists')),
      Ensure.theUrl(/seccion=checklists/),
      Click.on(Button('Nueva plantilla').first()),
      Click.on(Button('Crear plantilla').inside(TemplatePanel)),
      Ensure.that(TemplatePanel, containsText('Ponle un nombre')),
      Enter.theValue(name).into(Field('Nombre').inside(TemplatePanel)),
      Enter.theValue('Dormitorio principal').into(SectionName(1)),
      Enter.theValue('Cambiar sábanas').into(Point(1, 'Dormitorio principal')),
      Click.on(Button('Foto').first()),
      Enter.theValue('Limpiar el inodoro').into(Point(1, 'Baños')),
      Click.on(Button('Antes y después').inside(TemplatePanel).first()),
      Click.on(Button('Crear plantilla').inside(TemplatePanel)),
      Ensure.that(Toast, containsText(`Plantilla ${name} creada.`)),
      Reload.thePage(),
      Ensure.that(TemplateCard(name), containsText('2 puntos')),
      Click.on(Button(new RegExp(`^${name}`))),
      Ensure.that(Point(1, 'Dormitorio principal'), hasValue('Cambiar sábanas')),
      Enter.theValue('Cambiar sábanas y fundas').into(Point(1, 'Dormitorio principal')),
      Click.on(Button('Guardar cambios').inside(TemplatePanel)),
      Ensure.that(Toast.withText('Plantilla guardada.'), isVisible()),
      Ensure.eventually(TheTemplate(name), (it) =>
        it.toMatchObject({
          items: [
            { section: 'Dormitorio principal', text: 'Cambiar sábanas y fundas', requires_before_after: true, requires_photo: true },
            { section: 'Baños', text: 'Limpiar el inodoro' },
          ],
        }),
      ),
    );
  });

  test('una plantilla se duplica y se borra, y la propiedad que la usaba queda sin checklist', async ({ stage }) => {
    const { admin, api } = await aCompany(stage);
    const template = await createTemplate(api, unique('Base'));
    const code = aCode();
    await createProperty(api, { code, name: unique('Usa plantilla'), checklist_template_id: template.id });
    const copy = `Copia de ${template.name}`;

    await admin.attemptsTo(
      Visit.properties('?seccion=checklists'),
      Click.on(Button(`Duplicar ${template.name}`)),
      Ensure.that(Toast, containsText(`Creaste ${copy}.`)),
      Ensure.that(Field('Nombre').inside(TemplatePanel), hasValue(copy)),
      Click.on(Button('Cancelar').inside(TemplatePanel)),
      Ensure.that(TemplateCard(copy), isVisible()),
      Click.on(Button(`Borrar ${template.name}`)),
      Ensure.that(Confirmation, containsText('1 propiedad quedará sin checklist')),
      Click.on(Button('Borrar plantilla').inside(Confirmation)),
      Ensure.that(Toast.withText('Plantilla borrada.'), isVisible()),
      Reload.thePage(),
      Ensure.that(TemplateCard(copy), isVisible()),
      Ensure.that(TemplateCard(template.name), isGone()),
      Ensure.eventually(TheProperty(code), (it) => it.toMatchObject({ checklist_template_id: null })),
    );
  });
});
