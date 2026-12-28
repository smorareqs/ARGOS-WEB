import { CallTheApi, Choose, Click, Enter, Ensure, Interaction, Open, Reload, containsText, hasAttribute, hasCount, hasValue, isGone, isVisible } from '@screenplay';
import { Button, Cast, Text, dayFromToday, test } from '@support';
import { aProperty } from './data';
import { Download, TheDownloadedFile } from './tasks';
import { Entity, Entry, EntryHeader, ExportCsv, From, Main, Person, Search, To } from './ui';

test.describe('Bitácora', () => {
  test('dice quién hizo cada cambio y deja ver cómo quedó', async ({ stage }) => {
    const company = await stage.newCompany();
    const property = await aProperty(stage, company.admin);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/bitacora'),
      Ensure.that(Entry(property.code), containsText(company.admin.name)),
      Ensure.that(Entry(property.code), containsText(`dio de alta la propiedad ${property.code}`)),
      Click.on(EntryHeader.inside(Entry(property.code))),
      Ensure.that(Entry(property.code), containsText(property.name)),
      Ensure.that(Entry(property.code), containsText('Administrador')),
    );
  });

  test('lo que cambió se lee en palabras; lo técnico queda guardado aparte', async ({ stage }) => {
    const company = await stage.newCompany();
    const property = await aProperty(stage, company.admin);
    await stage.apiOf(company.admin).patch(`/properties/${property.id}`, { max_guests: 6 });
    const admin = await stage.signedIn(company.admin);
    const edited = Entry('editó la propiedad');
    await admin.attemptsTo(
      Open.url('/bitacora'),
      Click.on(EntryHeader.inside(edited)),
      Ensure.that(edited, containsText('6')),
      Ensure.that(Text(/"max_guests"/).inside(edited).first(), isGone()),
      Click.on(Text('Datos técnicos').inside(edited)),
      Ensure.that(Text(/"max_guests"/).inside(edited).first(), isVisible()),
    );
  });

  test('registra también las consultas de datos sensibles', async ({ stage }) => {
    const company = await stage.newCompany();
    const property = await aProperty(stage, company.admin);
    const api = stage.apiOf(company.admin);
    await api.patch(`/properties/${property.id}`, { access_info: 'Caja de llaves 1234' });
    await api.get(`/properties/${property.id}/access-info`);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/bitacora'),
      Ensure.that(Entry('consultó el acceso de'), containsText(property.code)),
      // El secreto no se copia a la bitácora.
      Ensure.that(Text('Caja de llaves 1234'), isGone()),
      Click.on(EntryHeader.inside(Entry('editó la propiedad'))),
      Ensure.that(Text(/Caja de llaves 1234/), isGone()),
    );
  });

  test('filtra por texto, persona, entidad y fechas, y los filtros quedan en la dirección', async ({ stage }) => {
    const company = await stage.newCompany();
    const one = await aProperty(stage, company.admin);
    const two = await aProperty(stage, company.admin);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/bitacora'),
      Ensure.that(Entry(one.code), isVisible()),
      Enter.theValue(two.code).into(Search),
      Ensure.that(Entry(two.code), isVisible()),
      Ensure.that(Entry(one.code), isGone()),
      Enter.theValue('').into(Search),
      Click.on(Entity('Propiedades')),
      Ensure.theUrl(/entidad=property/),
      Ensure.that(Entry(/./), hasCount(2)),
      Choose.option(company.admin.name).from(Person),
      Ensure.theUrl(/actor=/),
      Reload.thePage(),
      Ensure.that(Entity('Propiedades'), hasAttribute('aria-checked', 'true')),
      Ensure.that(Entry(/./), hasCount(2)),
      Enter.theValue(dayFromToday(-10)).into(From),
      Enter.theValue(dayFromToday(-1)).into(To),
      Ensure.theUrl(/hasta=/),
      Ensure.that(Main, containsText('Nada en ese rango')),
      Reload.thePage(),
      Ensure.that(To, hasValue(dayFromToday(-1))),
      Ensure.that(Main, containsText('Nada en ese rango')),
    );
  });

  test('exporta a CSV solo lo que está filtrado', async ({ stage }) => {
    const company = await stage.newCompany();
    const one = await aProperty(stage, company.admin);
    const two = await aProperty(stage, company.admin);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/bitacora'),
      Enter.theValue(one.code).into(Search),
      Ensure.that(Entry(two.code), isGone()),
      Download(ExportCsv),
      Ensure.eventually(TheDownloadedFile(), (it) => it.toContain(one.code)),
      Ensure.eventually(TheDownloadedFile(), (it) => it.not.toContain(two.code)),
    );
  });

  test('en inglés no deja textos en español en el detalle', async ({ stage }) => {
    const company = await stage.newCompany();
    const property = await aProperty(stage, company.admin);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Interaction.where('pone su cuenta en inglés', async (actor) => {
        await CallTheApi.as(actor).patch('/auth/me', { language: 'en' });
      }),
      Open.url('/bitacora'),
      Ensure.that(Button('User menu'), isVisible()),
      Click.on(EntryHeader.inside(Entry(property.code))),
      Ensure.that(Entry(property.code), containsText('Technical details')),
      Ensure.that(Text('Datos técnicos'), isGone()),
    );
  });

  test('quien no tiene permiso no la ve', async ({ stage }) => {
    const elena = await stage.signedIn(Cast.elena);
    await elena.attemptsTo(Open.url('/bitacora'), Ensure.theUrl(/\/inicio$/), Ensure.that(ExportCsv, isGone()));
  });
});
