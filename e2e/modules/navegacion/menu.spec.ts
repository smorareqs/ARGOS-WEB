import { Click, Ensure, Enter, Open, Press, containsText, isGone, isVisible } from '@screenplay';
import { Cast, Toast, test } from '@support';
import { WatchTheApi } from './questions';
import { PLATFORM, ROLES, SECTIONS } from './sections';
import { EnsureEverySectionLoads, EnsureNothingOverflows, VisitFromTheMenu } from './tasks';
import { GlobalSearch, MenuButton, NavLink, NavLinks, readsExactly } from './ui';

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true };

for (const { role, who, menu, denied } of ROLES) {
  test.describe(role, () => {
    test('su menú muestra lo que le toca y cada sección abre sin errores', async ({ stage }) => {
      test.setTimeout(90_000);
      const person = await stage.signedIn(who);
      await person.attemptsTo(
        WatchTheApi(),
        Open.url('/inicio'),
        Click.on(MenuButton),
        Ensure.that(NavLinks, readsExactly(menu)),
        Press.key('Escape'),
      );
      await person.attemptsTo(EnsureEverySectionLoads(menu.map((s) => [s, SECTIONS[s]] as const)));
    });

    if (denied.length) {
      test('una sección sin permiso lo devuelve a Inicio con un aviso', async ({ stage }) => {
        const person = await stage.signedIn(who);
        for (const section of denied) {
          await person.attemptsTo(
            Open.url(SECTIONS[section]),
            Ensure.theUrl(/\/inicio$/),
            Ensure.that(Toast, containsText('No tienes acceso a esa sección.')),
          );
        }
        await person.attemptsTo(Open.url('/plataforma/empresas'), Ensure.theUrl(/\/inicio$/));
      });
    }

    test('en un teléfono ninguna sección se desborda', async ({ stage }) => {
      test.setTimeout(90_000);
      const person = await stage.signedIn(who, PHONE);
      await person.attemptsTo(EnsureNothingOverflows(menu.map((s) => SECTIONS[s])));
    });
  });
}

test.describe('En un teléfono', () => {
  test('el menú abre, lleva a la sección y se cierra', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana, PHONE);
    await ana.attemptsTo(
      WatchTheApi(),
      Open.url('/inicio'),
      VisitFromTheMenu('Propiedades', SECTIONS.Propiedades),
      Ensure.that(MenuButton, isVisible()),
      VisitFromTheMenu('Configuración', SECTIONS.Configuración),
      VisitFromTheMenu('Inicio', SECTIONS.Inicio),
    );
  });
});

test.describe('Administración de ARGOS', () => {
  test('su menú es el de la plataforma y cada sección abre sin errores', async ({ stage }) => {
    const paula = await stage.signedIn(Cast.paula);
    await paula.attemptsTo(
      WatchTheApi(),
      Open.url('/plataforma'),
      Click.on(MenuButton),
      Ensure.that(NavLinks, readsExactly(Object.keys(PLATFORM))),
      Press.key('Escape'),
    );
    await paula.attemptsTo(EnsureEverySectionLoads(Object.entries(PLATFORM)));
  });

  test('las secciones de una empresa la devuelven a la consola', async ({ stage }) => {
    const paula = await stage.signedIn(Cast.paula);
    for (const route of ['/inicio', '/propiedades', '/metricas', '/bitacora', '/configuracion']) {
      await paula.attemptsTo(Open.url(route), Ensure.theUrl(/\/plataforma(\/empresas)?$/));
    }
  });

  test('en un teléfono ninguna sección se desborda', async ({ stage }) => {
    const paula = await stage.signedIn(Cast.paula, PHONE);
    await paula.attemptsTo(EnsureNothingOverflows(Object.values(PLATFORM)));
  });
});

test('los módulos que la empresa no tiene contratados no salen en el menú', async ({ stage }) => {
  const company = await stage.newCompany({ reservations: false, parking: false, shared_areas: false });
  const admin = await stage.signedIn(company.admin);
  await admin.attemptsTo(
    Open.url('/inicio'),
    Click.on(MenuButton),
    Ensure.that(NavLink('Propiedades'), isVisible()),
    Ensure.that(NavLink('Reservas'), isGone()),
    Ensure.that(NavLink('Parqueos'), isGone()),
    Ensure.that(NavLink('Áreas comunes'), isGone()),
  );
});

test('la búsqueda de la barra superior encuentra una propiedad', async ({ stage }) => {
  const ana = await stage.signedIn(Cast.ana);
  await ana.attemptsTo(
    Open.url('/inicio'),
    Enter.theValue('Botánica').into(GlobalSearch),
    Press.key('Enter'),
    // ux-ui.md §3.2: la búsqueda global lista resultados (o lleva a ellos).
    Ensure.theUrl(/(\?|&)q=|\/propiedades/),
  );
});
