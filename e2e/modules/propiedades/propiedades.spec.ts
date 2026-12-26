import { Choose, Click, Ensure, Enter, Reload, containsText, hasValue, isChecked, isGone, isVisible } from '@screenplay';
import { Button, Confirmation, ErrorMessage, Field, Heading, MenuItem, Option, Row, Tab, Text, Toast, test, unique } from '@support';
import { aCode, aCompany, createBuilding, createProperty } from './data';
import { TheProperty } from './questions';
import { Confirm, Visit } from './tasks';
import {
  ActionsMenu, BuildingFilter, BuildingGroup, CreatePanel, Datum, EditPanel, History, OtherPropertySelect, PageBody,
  PropertyCard, SearchBox, SummaryPanel, UnitTile,
} from './ui';

test.describe('Propiedades: lista y ficha', () => {
  test('la lista muestra las propiedades en sus tres vistas y el resumen abre la ficha', async ({ stage }) => {
    const { admin, api } = await aCompany(stage);
    const building = await createBuilding(api, unique('Torre'));
    const code = aCode();
    const name = unique('Apartamento');
    await createProperty(api, { code, name, building_id: building.id });

    await admin.attemptsTo(
      Visit.properties(),
      Ensure.that(UnitTile(code).inside(BuildingGroup(building.name)), isVisible()),
      Click.on(Option('Fotos')),
      Ensure.theUrl(/vista=fotos/),
      Ensure.that(PropertyCard(name), isVisible()),
      Click.on(Option('Tabla')),
      Ensure.theUrl(/vista=tabla/),
      Ensure.that(Row(code), containsText(name)),
      Reload.thePage(),
      Ensure.that(Row(code), isVisible()),
      Click.on(Row(code)),
      Ensure.theUrl(new RegExp(`ver=${code}`)),
      Ensure.that(Heading(name).inside(SummaryPanel), isVisible()),
      Click.on(Button('Abrir ficha').inside(SummaryPanel)),
      Ensure.theUrl(new RegExp(`/propiedades/${code}$`)),
      Ensure.that(Heading(name).first(), isVisible()),
      Ensure.that(Datum('Edificio'), containsText(building.name)),
    );
  });

  test('la administradora da de alta una propiedad desde la pantalla y queda guardada', async ({ stage }) => {
    const { admin } = await aCompany(stage);
    const code = aCode('AL');
    const name = unique('Casa');

    await admin.attemptsTo(
      Visit.properties(),
      Click.on(Button('Nueva propiedad').first()),
      Enter.theValue(code.toLowerCase()).into(Field('Código').inside(CreatePanel)),
      Enter.theValue(name).into(Field('Nombre').inside(CreatePanel)),
      Click.on(Option('Casa').inside(CreatePanel)),
      Enter.theValue('Antigua Guatemala').into(Field('Zona').inside(CreatePanel)),
      Enter.theValue(3).into(Field('Habitaciones').inside(CreatePanel)),
      Enter.theValue(6).into(Field('Huéspedes').inside(CreatePanel)),
      Click.on(Button('Crear propiedad').inside(CreatePanel)),
      Ensure.that(Toast, containsText(`Propiedad ${code} creada.`)),
      Ensure.that(CreatePanel, isGone()),
      Reload.thePage(),
      Ensure.that(UnitTile(code), isVisible()),
      Ensure.eventually(TheProperty(code), (it) => it.toMatchObject({ name, type: 'house', zone: 'Antigua Guatemala', bedrooms: 3, max_guests: 6 })),
      Visit.property(code),
      Ensure.that(Datum('Huéspedes'), containsText('6')),
      Ensure.that(Datum('Zona'), containsText('Antigua Guatemala')),
    );
  });

  test('el alta rechaza campos vacíos, números imposibles y un código repetido', async ({ stage }) => {
    const { admin, api } = await aCompany(stage);
    const code = aCode();
    await createProperty(api, { code, name: unique('Original') });

    await admin.attemptsTo(
      Visit.properties(),
      Click.on(Button('Nueva propiedad').first()),
      Click.on(Button('Crear propiedad').inside(CreatePanel)),
      Ensure.that(CreatePanel, containsText('Escribe un código corto.')),
      Ensure.that(CreatePanel, containsText('Escribe el nombre con el que el equipo la reconoce.')),
      Enter.theValue(code).into(Field('Código').inside(CreatePanel)),
      Enter.theValue('Otra con el mismo código').into(Field('Nombre').inside(CreatePanel)),
      Enter.theValue(120).into(Field('Huéspedes').inside(CreatePanel)),
      Ensure.that(CreatePanel, containsText('De 0 a 99')),
      Enter.theValue(2).into(Field('Huéspedes').inside(CreatePanel)),
      Click.on(Button('Crear propiedad').inside(CreatePanel)),
      Ensure.that(ErrorMessage.inside(CreatePanel), containsText(/código/i)),
      Ensure.that(CreatePanel, isVisible()),
    );
  });

  test('al editar la ficha se guardan los cambios y quedan en el historial', async ({ stage }) => {
    const { admin, api } = await aCompany(stage);
    const code = aCode();
    await createProperty(api, { code, name: unique('Antes') });
    const renamed = unique('Después');

    await admin.attemptsTo(
      Visit.property(code),
      Click.on(Button('Editar').first()),
      Ensure.that(Field('Código').inside(EditPanel), hasValue(code)),
      Enter.theValue(renamed).into(Field('Nombre').inside(EditPanel)),
      Enter.theValue(5).into(Field('Huéspedes').inside(EditPanel)),
      Click.on(Button('Guardar cambios').inside(EditPanel)),
      Ensure.that(Toast, containsText('Cambios guardados.')),
      Reload.thePage(),
      Ensure.that(Heading(renamed).first(), isVisible()),
      Ensure.that(Datum('Huéspedes'), containsText('5')),
      Click.on(Tab('Historial')),
      Ensure.theUrl(/seccion=historial/),
      Ensure.that(History, containsText('editó los datos')),
      Ensure.that(History, containsText(/Cambió .*nombre/)),
      Ensure.that(History, containsText('dio de alta la propiedad')),
    );
  });

  test('una propiedad se desactiva, se filtra como inactiva, se reactiva y se borra', async ({ stage }) => {
    const { admin, api } = await aCompany(stage);
    const code = aCode();
    const name = unique('Temporal');
    await createProperty(api, { code, name });
    const other = aCode('Q');
    await createProperty(api, { code: other, name: unique('Se queda') });

    await admin.attemptsTo(
      Visit.property(code),
      Click.on(ActionsMenu),
      Click.on(MenuItem('Desactivar')),
      Ensure.that(Confirmation, containsText(`¿Desactivar ${code}?`)),
      Confirm('Desactivar'),
      Ensure.that(Toast, containsText('Propiedad desactivada.')),
      Ensure.eventually(TheProperty(code), (it) => it.toMatchObject({ is_active: false })),
      Visit.properties('?vista=tabla&estado=inactive'),
      Ensure.that(Row(code), containsText('Inactiva')),
      Ensure.that(Row(other), isGone()),
      Visit.property(code),
      Click.on(ActionsMenu),
      Click.on(MenuItem('Activar')),
      Ensure.that(Toast, containsText('Propiedad activada.')),
      Ensure.eventually(TheProperty(code), (it) => it.toMatchObject({ is_active: true })),
      Click.on(ActionsMenu),
      Click.on(MenuItem('Borrar propiedad')),
      Ensure.that(Confirmation, containsText(name)),
      Click.on(Button('Borrar propiedad').inside(Confirmation)),
      Ensure.theUrl(/\/propiedades$/),
      Ensure.that(UnitTile(other), isVisible()),
      Ensure.that(UnitTile(code), isGone()),
      Ensure.eventually(TheProperty(code), (it) => it.toBeUndefined()),
    );
  });

  test('la búsqueda, los filtros y la vista viven en la URL y sobreviven a recargar', async ({ stage }) => {
    const { admin, api } = await aCompany(stage);
    const north = await createBuilding(api, unique('Norte'));
    const south = await createBuilding(api, unique('Sur'));
    const a = aCode('AA');
    const b = aCode('BB');
    const nameA = unique('Mirador');
    await createProperty(api, { code: a, name: nameA, building_id: north.id });
    await createProperty(api, { code: b, name: unique('Jardín'), building_id: south.id });

    await admin.attemptsTo(
      Visit.properties('?vista=tabla'),
      Ensure.that(Row(b), isVisible()),
      Enter.theValue('mirador').into(SearchBox),
      Ensure.theUrl(/q=mirador/),
      Ensure.that(Row(a), isVisible()),
      Ensure.that(Row(b), isGone()),
      Reload.thePage(),
      Ensure.that(SearchBox, hasValue('mirador')),
      Ensure.that(Row(b), isGone()),
      Enter.theValue('nada que exista').into(SearchBox),
      Ensure.that(Text('Nada coincide con tu búsqueda'), isVisible()),
      Click.on(Button('Limpiar filtros')),
      Ensure.theUrl(/\/propiedades\?vista=tabla$/),
      Ensure.that(Row(b), isVisible()),
      Choose.option(south.name).from(BuildingFilter),
      Ensure.theUrl(new RegExp(`edificio=${south.id}`)),
      Ensure.that(Row(a), isGone()),
      Choose.option('Todos los edificios').from(BuildingFilter),
      Click.on(Option('Sin asignados')),
      Ensure.theUrl(/estado=unassigned/),
      Reload.thePage(),
      Ensure.that(Option('Sin asignados'), isChecked()),
      Ensure.that(Row(a), isVisible()),
      Ensure.that(Row(b), isVisible()),
    );
  });

  test('desde la ficha se salta a otra propiedad y una que no existe lo dice', async ({ stage }) => {
    const { admin, api } = await aCompany(stage);
    const a = aCode('AA');
    const b = aCode('BB');
    const nameB = unique('Segunda');
    await createProperty(api, { code: a, name: unique('Primera') });
    await createProperty(api, { code: b, name: nameB });

    await admin.attemptsTo(
      Visit.property(a),
      Choose.option(`${b} · ${nameB}`).from(OtherPropertySelect),
      Ensure.theUrl(new RegExp(`/propiedades/${b}$`)),
      Ensure.that(Heading(nameB).first(), isVisible()),
      Visit.property('NO-EXISTE'),
      Ensure.that(PageBody, containsText('No encontramos esa propiedad')),
      Click.on(Button('Volver a Propiedades')),
      Ensure.theUrl(/\/propiedades$/),
    );
  });
});
