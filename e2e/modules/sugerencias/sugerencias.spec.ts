import { expect } from '@playwright/test';
import { Click, Ensure, Open, Press, Reload, containsText, hasValue, isFocused, isGone, isVisible } from '@screenplay';
import { Button, Cast, Drawer, Field, Heading, Option, Tab, Toast, test, unique } from '@support';
import { aHome } from '../itinerario/data';
import { Console, EditCompany, FindCompany, SaveCompany, Toggle } from '../plataforma/tasks';
import { OpenInbox, OpenTheSheet, ReceivedFrom, SendIt, ShotWidth, Write, giveTheButton } from './tasks';
import { InboxRow, Opened, ReceivedShot, Screenshot, Sheet, Steps, SuggestionsButton } from './ui';

test.describe('Sugerencias', () => {
  test('manda una con un panel abierto y ARGOS la recibe con la captura, la pantalla y el error', async ({ stage }) => {
    // Con una casa: sin propiedades el itinerario todavía no ofrece crear tareas.
    const { company } = await aHome(stage);
    await giveTheButton(stage, company);
    const title = unique('No me deja guardar');
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      // Una tarea que no existe: la petición falla y queda anotada.
      Open.url('/itinerario?tarea=00000000-0000-4000-8000-000000000000'),
      Ensure.that(Toast.first(), isVisible()),
      Click.on(Button('Nueva tarea').first()),
      Ensure.that(Drawer('Nueva tarea'), isVisible()),
      OpenTheSheet(),
      Ensure.that(Field('Título').inside(Sheet), isFocused()),
      Ensure.that(Screenshot.inside(Sheet), isVisible()),
      SendIt(),
      Ensure.that(Sheet, containsText('Ponle un título corto.')),
      Write(title, 'Le doy guardar y no pasa nada.'),
      SendIt(),
      Ensure.that(Sheet, containsText('Ya nos llegó')),
      Click.on(Button('Listo').inside(Sheet)),
      Ensure.that(Sheet, isGone()),
      // Lo que estaba haciendo sigue como estaba.
      Ensure.that(Drawer('Nueva tarea'), isVisible()),
    );

    const paula = await stage.signedIn(Cast.paula);
    await paula.attemptsTo(
      OpenInbox(),
      Ensure.that(InboxRow(title), containsText('1 falla')),
      Click.on(InboxRow(title)),
      Ensure.that(Opened, containsText('Le doy guardar y no pasa nada.')),
      Ensure.that(Opened, containsText(company.name)),
      Ensure.that(Opened, containsText('Itinerario · Nueva tarea')),
      Ensure.that(Opened, containsText('/itinerario')),
      Ensure.that(Steps, containsText('/tasks/00000000-0000-4000-8000-000000000000 → 404')),
      Ensure.that(Steps, containsText('Tocó Nueva tarea')),
      Ensure.that(ReceivedShot, isVisible()),
      Ensure.eventually(ShotWidth, (it) => it.toBeGreaterThan(1000)),
      Click.on(Option('En revisión').inside(Opened)),
      Ensure.that(Toast.first(), containsText('Quedó como «En revisión».')),
      Ensure.that(InboxRow(title), isGone()),
      Reload.thePage(),
      Click.on(Tab('En revisión')),
      Ensure.that(InboxRow(title), isVisible()),
    );
  });

  test('un colaborador también puede, sin captura; cerrar no borra lo escrito', async ({ stage }) => {
    const company = await stage.newCompany();
    await giveTheButton(stage, company);
    const cleaner = await stage.newMember(company, 'cleaner');
    const title = unique('Quiero ver mi semana');
    const persona = await stage.signedIn(cleaner);
    await persona.attemptsTo(
      Open.url('/inicio'),
      OpenTheSheet(),
      Write(title, 'En grande, con los nombres de las casas.'),
      Ensure.that(Screenshot.inside(Sheet), isVisible()),
      Press.key('Escape'),
      Ensure.that(Sheet, isGone()),
      OpenTheSheet(),
      Ensure.that(Field('Título').inside(Sheet), hasValue(title)),
      Click.on(Button('Quitar').inside(Sheet)),
      SendIt(),
      Ensure.that(Sheet, containsText('Ya nos llegó')),
      Ensure.eventually(ReceivedFrom(stage, company), (it) =>
        it.toEqual([expect.objectContaining({ title, status: 'new', has_screenshot: false, role: 'Colaborador de limpieza' })]),
      ),
    );
  });

  test('ARGOS le prende y le apaga el botón a una empresa', async ({ stage }) => {
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin);
    const paula = await stage.signedIn(Cast.paula);
    const flip = [Console.companies(), FindCompany(company.name), EditCompany(company.name), Toggle('Botón de sugerencias'), SaveCompany(), Ensure.that(Drawer('Editar empresa'), isGone())];
    await admin.attemptsTo(Open.url('/inicio'), Ensure.that(Heading(/./).first(), isVisible()), Ensure.that(SuggestionsButton, isGone()));
    await paula.attemptsTo(...flip);
    await admin.attemptsTo(Reload.thePage(), Ensure.that(SuggestionsButton, isVisible()));
    await paula.attemptsTo(...flip);
    await admin.attemptsTo(Reload.thePage(), Ensure.that(Heading(/./).first(), isVisible()), Ensure.that(SuggestionsButton, isGone()));
  });

  test('la bandeja es solo de ARGOS', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    await ana.attemptsTo(OpenInbox(), Ensure.theUrl(/\/inicio/));
  });
});
