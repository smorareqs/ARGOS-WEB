import { CallTheApi, Choose, Click, Ensure, Enter, Question, Reload, containsText, hasCount, hasValue, isDisabled, isGone, isVisible } from '@screenplay';
import { expect } from '@playwright/test';
import { Button, Confirmation, MenuItem, Tab, Toast, aPhoto, test, unique } from '@support';
import { Property, aCode, aCompany, createProperty, createTemplate, userId } from './data';
import { TheProperty } from './questions';
import { UploadCover, Visit } from './tasks';
import {
  AccessLog, AccessText, ActionsMenu, CoverPhoto, History, PageBody, PeopleNow, PickerOption, TemplateSelect,
} from './ui';

const TheAccess = (property: Property) =>
  Question.about('el acceso guardado', (actor) =>
    CallTheApi.as(actor).get<{ text: string }>(`/properties/${property.id}/access-info`).then((a) => a.text),
  );

test.describe('Propiedades: pestañas de la ficha', () => {
  test('el acceso se guarda cifrado, solo se ve con «Mostrar» y queda quién lo consultó', async ({ stage }) => {
    const { company, admin, api } = await aCompany(stage);
    const code = aCode();
    const property = await createProperty(api, { code, name: unique('Acceso') });
    const secret = `Caja de llaves ${code}\nWifi: ${unique('clave')}`;

    await admin.attemptsTo(
      Visit.property(code, 'acceso'),
      Ensure.that(PageBody, containsText('aún no tiene información de acceso')),
      Ensure.that(AccessLog, containsText('Nadie lo ha consultado todavía.')),
      Enter.theValue(secret).into(AccessText),
      Click.on(Button('Guardar acceso')),
      Ensure.that(Toast, containsText('Acceso guardado y cifrado.')),
      Reload.thePage(),
      Ensure.that(Button('Mostrar'), isVisible()),
      Ensure.that(PageBody, containsText('•••• •••• ••••')),
      Ensure.that(PageBody.withText(`Caja de llaves ${code}`), hasCount(0)),
      Click.on(Button('Mostrar')),
      Ensure.that(PageBody, containsText(`Caja de llaves ${code}`)),
      Ensure.that(AccessLog, containsText(company.admin.name)),
      Ensure.eventually(TheAccess(property), (it) => it.toBe(secret)),
      Click.on(Button('Borrar acceso')),
      Click.on(Button('Borrar acceso').inside(Confirmation)),
      Ensure.that(Toast, containsText('Acceso borrado.')),
      Ensure.eventually(TheProperty(code), (it) => it.toMatchObject({ has_access_info: false })),
    );
  });

  test('la plantilla de checklist elegida en la ficha se guarda', async ({ stage }) => {
    const { admin, api } = await aCompany(stage);
    const code = aCode();
    const template = await createTemplate(api, unique('Profunda'));
    await createProperty(api, { code, name: unique('Con lista') });

    await admin.attemptsTo(
      Visit.property(code, 'checklist'),
      Choose.option(template.name).from(TemplateSelect),
      Ensure.that(Toast, containsText('Checklist actualizado.')),
      Reload.thePage(),
      Ensure.that(TemplateSelect, hasValue(template.id)),
      Ensure.that(PageBody, containsText('Lavar la vajilla')),
      Choose.option('Sin checklist').from(TemplateSelect),
      Ensure.that(Toast.withText('La propiedad quedó sin checklist.'), isVisible()),
      Ensure.eventually(TheProperty(code), (it) => it.toMatchObject({ checklist_template_id: null })),
    );
  });

  test('se asignan colaboradores y propietarios desde sus pestañas', async ({ stage }) => {
    const { company, admin, api } = await aCompany(stage);
    const cleaner = await stage.newMember(company, 'cleaner', 'Limpieza');
    const owner = await stage.newMember(company, 'owner', 'Dueña');
    const code = aCode();
    await createProperty(api, { code, name: unique('Equipo') });
    const cleanerId = await userId(api, company.id, cleaner.email);
    const ownerId = await userId(api, company.id, owner.email);

    await admin.attemptsTo(
      Visit.property(code, 'asignados'),
      Ensure.that(Button('Guardar'), isDisabled()),
      Click.on(PickerOption(cleaner.name)),
      Click.on(Button('Guardar')),
      Ensure.that(Toast, containsText('Asignados guardados.')),
      Reload.thePage(),
      Ensure.that(PeopleNow('Asignados ahora'), containsText(cleaner.name)),
      Click.on(Tab('Propietarios')),
      Ensure.theUrl(/seccion=propietarios/),
      Click.on(PickerOption(owner.name)),
      Click.on(Button('Guardar')),
      Ensure.that(Toast.withText('Propietarios guardados.'), isVisible()),
      Reload.thePage(),
      Ensure.that(PeopleNow('Propietarios ahora'), containsText(owner.name)),
      Ensure.eventually(TheProperty(code), (it) =>
        it.toMatchObject({ assigned: [{ user_id: cleanerId }], owners: [{ user_id: ownerId }] }),
      ),
    );
  });

  test('la foto de portada se sube, se ve tras recargar y se puede quitar', async ({ stage }) => {
    const { admin, api } = await aCompany(stage);
    const code = aCode();
    await createProperty(api, { code, name: unique('Foto') });

    await admin.attemptsTo(
      Visit.property(code),
      UploadCover(aPhoto()),
      Ensure.that(Toast, containsText('Foto actualizada.')),
      Reload.thePage(),
      Ensure.that(Button('Cambiar foto'), isVisible()),
      Ensure.that(CoverPhoto, isVisible()),
      Ensure.eventually(TheProperty(code), (it) => it.toMatchObject({ cover_url: expect.stringContaining('http') })),
      Click.on(ActionsMenu),
      Click.on(MenuItem('Quitar la foto')),
      Ensure.that(Toast.withText('Foto quitada.'), isVisible()),
      Ensure.that(CoverPhoto, isGone()),
      Ensure.that(Button('Subir foto'), isVisible()),
      Click.on(Tab('Historial')),
      Ensure.that(History, containsText(/Cambió .*foto/)),
    );
  });
});
