import { CallTheApi, Choose, Click, Enter, Ensure, Reload, Upload, containsText, isGone, isVisible } from '@screenplay';
import { Button, Cast, Confirmation, ErrorMessage, Field, Tab, Toast, aPdf, dayFromToday, test, unique } from '@support';
import { aProperty, anAsset, labelOf } from './data';
import { DocumentsOf, TheAsset, TheTicket } from './questions';
import { Visit } from './tasks';
import { AssetDrawer, Combo, DocumentInput, Item, ReportDrawer } from './ui';

test.describe('Mantenimiento · activos', () => {
  test('se da de alta un activo y queda guardado; el formulario valida nombre y fechas', async ({ stage }) => {
    const mario = await stage.signedIn(Cast.mario);
    const name = unique('Calentador');
    const property = await aProperty(CallTheApi.as(mario));
    const form = AssetDrawer;

    await mario.attemptsTo(
      Visit.maintenance('?tab=activos'),
      Click.on(Button('Nuevo activo')),
      Click.on(Button('Dar de alta')),
      Ensure.that(ErrorMessage.withText('Ponle un nombre que se reconozca.'), isVisible()),
      Enter.theValue(name).into(Field('Nombre')),
      Choose.option(labelOf(property)).from(Combo('Propiedad')),
      Enter.theValue('Rheem').into(Field('Marca')),
      Enter.theValue(dayFromToday(-10)).into(Field('Instalado')),
      Enter.theValue(dayFromToday(-20)).into(Field('Garantía hasta')),
      Click.on(Button('Dar de alta')),
      Ensure.that(ErrorMessage.withText('Termina antes de la instalación.'), isVisible()),
      Enter.theValue(dayFromToday(365)).into(Field('Garantía hasta')),
      Click.on(Button('Dar de alta')),
      Ensure.that(Toast.withText('Activo dado de alta.'), isVisible()),
      Ensure.eventually(TheAsset(name), (it) => it.toMatchObject({ brand: 'Rheem', status: 'operational', is_active: true })),
    );
    await mario.attemptsTo(
      Visit.maintenance('?tab=activos'),
      Ensure.that(Item(name), isVisible()),
      Click.on(Item(name).first()),
      Ensure.theUrl(/activo=/),
      Reload.thePage(),
      Ensure.that(form, containsText(name)),
      Ensure.that(form, containsText('Rheem')),
    );
  });

  test('cambiar su estado, adjuntar y quitar un documento, y darlo de baja', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    const asset = await anAsset(CallTheApi.as(ana));

    await ana.attemptsTo(
      Visit.maintenance(`?tab=activos&activo=${asset.id}`),
      Choose.option('Fuera de servicio').from(Combo('Estado del activo').inside(AssetDrawer)),
      Ensure.eventually(TheAsset(asset.name), (it) => it.toMatchObject({ status: 'out_of_service' })),
      Upload.file(aPdf('garantia.pdf')).to(DocumentInput.inside(AssetDrawer)),
      Ensure.that(Toast.withText('Documento adjunto.'), isVisible()),
      Reload.thePage(),
      Ensure.that(AssetDrawer, containsText('garantia.pdf')),
      Ensure.eventually(TheAsset(asset.name), (it) => it.toMatchObject({ status: 'out_of_service' })),
      Ensure.eventually(DocumentsOf(asset.id), (it) => it.toBe(1)),
      Click.on(Button('Quitar garantia.pdf').inside(AssetDrawer)),
      Click.on(Button('Quitar').inside(Confirmation)),
      Ensure.that(Toast.withText('Documento quitado.'), isVisible()),
      Ensure.eventually(DocumentsOf(asset.id), (it) => it.toBe(0)),
      Click.on(Button('Dar de baja').inside(AssetDrawer)),
      Click.on(Button('Dar de baja').inside(Confirmation)),
      Ensure.eventually(TheAsset(asset.name), (it) => it.toMatchObject({ is_active: false })),
    );
  });

  test('desde un activo se reporta una incidencia que queda ligada a él', async ({ stage }) => {
    const mario = await stage.signedIn(Cast.mario);
    const asset = await anAsset(CallTheApi.as(mario));
    const title = unique('No enfría');

    await mario.attemptsTo(
      Visit.maintenance(`?tab=activos&activo=${asset.id}`),
      Click.on(Button('Reportar').inside(AssetDrawer)),
      Enter.theValue(title).into(Field('Qué pasa').inside(ReportDrawer)),
      Click.on(Button('Reportar').inside(ReportDrawer)),
      Ensure.that(Toast.withText('reportada'), isVisible()),
      Ensure.eventually(TheTicket(title), (it) => it.toMatchObject({ asset_id: asset.id })),
    );
  });

  test('limpieza ve los activos pero no puede tocarlos', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    const maria = await stage.signedIn(Cast.maria);
    const [mine] = (await CallTheApi.as(maria).get<{ items: { id: string }[] }>('/properties', { limit: 50 })).items;
    const asset = await CallTheApi.as(ana).post<{ id: string; name: string }>('/assets', { property_id: mine.id, category: 'hvac', name: unique('Ventilador') });

    await maria.attemptsTo(
      Visit.maintenance('?tab=activos'),
      Ensure.that(Tab('Activos'), isVisible()),
      Click.on(Item(asset.name).first()),
      Ensure.that(AssetDrawer, containsText(asset.name)),
      Ensure.that(Button('Dar de baja').inside(AssetDrawer), isGone()),
      Ensure.that(Button('Editar').inside(AssetDrawer), isGone()),
      Ensure.that(Combo('Estado del activo').inside(AssetDrawer), isGone()),
    );
  });
});
