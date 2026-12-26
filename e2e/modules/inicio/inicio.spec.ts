import { Click, Ensure, Open, Reload, containsText, hasAttribute, isGone, isVisible } from '@screenplay';
import { Button, Cast, Link, Text, Toast, test } from '@support';
import { aBrokenAsset, aProperty, anIncidentAndAPlan } from './data';
import {
  AcknowledgeButton, Activity, AnyDialog, Figure, Greeting, MapArea, NewTask, Pending, PendingTitle, PlaceUnit, Places,
  ReportIncident, Today, Upcoming, ViewAsMap,
} from './ui';

test.describe('Inicio', () => {
  test('una empresa nueva ve su panel en cero, sin datos inventados', async ({ stage }) => {
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(Greeting, containsText('Admin')),
      Ensure.that(Today, containsText('0 de 0')),
      Ensure.that(Figure('0 incidencias'), isVisible()),
      Ensure.that(Figure('0 llegadas'), isVisible()),
      Ensure.that(Pending, containsText('Todo al día. No hay nada pendiente.')),
      Ensure.that(Places, containsText('Todavía no hay propiedades activas.')),
      Ensure.that(Upcoming, containsText('Nada programado en los próximos 30 días.')),
      Ensure.that(Text('limpiezas de muestra'), isGone()),
    );
  });

  test('sin el módulo de reservas no muestra llegadas que no existen', async ({ stage }) => {
    const company = await stage.newCompany({ reservations: false });
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(Open.url('/inicio'), Ensure.that(Today, containsText('0 de 0')), Ensure.that(Figure(/llegada/), isGone()));
  });

  test('resume lo de sus propiedades y cada bloque lleva a donde se atiende', async ({ stage }) => {
    const company = await stage.newCompany();
    const property = await aProperty(stage, company.admin);
    const asset = await aBrokenAsset(stage, company.admin, property);
    const { plan } = await anIncidentAndAPlan(stage, company.admin, property, asset.id);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(Pending, containsText(asset.name)),
      Ensure.that(Figure('1 incidencia'), isVisible()),
      Ensure.that(Activity, containsText(property.code)),
      Ensure.that(Upcoming, containsText(plan)),
      Ensure.that(Upcoming, containsText(property.code)),
      Click.on(PlaceUnit(property.name)),
      Ensure.theUrl(new RegExp(`/propiedades\\?ver=${property.code}`)),
      Ensure.that(AnyDialog, containsText(property.name)),
      Open.url('/inicio'),
      Click.on(Button('Ver activo').inside(Pending)),
      Ensure.theUrl(new RegExp(`/mantenimiento\\?tab=activos&activo=${asset.id}`)),
      Ensure.that(AnyDialog, containsText(asset.name)),
    );
  });

  test('reconocer una alerta la marca como atendida y no la vuelve a pedir', async ({ stage }) => {
    const company = await stage.newCompany();
    const property = await aProperty(stage, company.admin);
    const asset = await aBrokenAsset(stage, company.admin, property);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(PendingTitle, containsText('1')),
      Click.on(AcknowledgeButton(asset.alert)),
      Ensure.that(Toast, containsText('Alerta reconocida')),
      Ensure.that(AcknowledgeButton(asset.alert), isGone()),
      Reload.thePage(),
      // Sigue abierta hasta resolverse, pero ya está reconocida: no se reconoce dos veces.
      Ensure.that(PendingTitle, containsText('1')),
      Ensure.that(Pending, containsText(asset.name)),
      Ensure.that(AcknowledgeButton(asset.alert), isGone()),
    );
  });

  test('desde el encabezado se reporta una incidencia o se crea una tarea', async ({ stage }) => {
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      Click.on(ReportIncident),
      Ensure.theUrl(/\/mantenimiento/),
      Ensure.that(AnyDialog, isVisible()),
      Open.url('/inicio'),
      Click.on(NewTask),
      Ensure.theUrl(/\/itinerario/),
      Ensure.that(AnyDialog, isVisible()),
    );
  });

  test('las propiedades se ven como edificios o en el mapa, y recuerda cuál', async ({ stage }) => {
    const company = await stage.newCompany();
    const property = await aProperty(stage, company.admin);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(PlaceUnit(property.name), isVisible()),
      Click.on(ViewAsMap),
      Ensure.that(MapArea, isVisible()),
      Reload.thePage(),
      Ensure.that(ViewAsMap, hasAttribute('aria-checked', 'true')),
      Ensure.that(MapArea, isVisible()),
    );
  });

  test('a quien es de limpieza no le ofrece lo que no puede abrir', async ({ stage }) => {
    const maria = await stage.signedIn(Cast.maria);
    await maria.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(Greeting, containsText('María')),
      Ensure.that(ReportIncident, isVisible()),
      Ensure.that(NewTask, isGone()),
      // Alertas, Bitácora y Colaboradores responden «No tienes acceso a esa sección».
      Ensure.that(Link('Ver todas').inside(Pending), isGone()),
      Ensure.that(Link('Bitácora').inside(Activity), isGone()),
      Click.on(Button('Abrir menú')),
      Ensure.that(Link('Mantenimiento').first(), isVisible()),
      Ensure.that(Link('Colaboradores'), isGone()),
    );
  });
});
