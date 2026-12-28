import { Click, Ensure, Open, Reload, containsText, hasAttribute, isGone, isVisible } from '@screenplay';
import { Button, Cast, Link, Text, Toast, test } from '@support';
import { aBrokenAsset, aProperty, anIncidentAndAPlan } from './data';
import {
  AcknowledgeButton, Activity, AnyDialog, Figure, Greeting, Guide, MapArea, NewTask, Pending, PendingTitle, PlaceUnit,
  ReportIncident, Today, Upcoming, ViewAsMap,
} from './ui';

test.describe('Inicio', () => {
  test('una empresa nueva ve por dónde empezar, y cada paso abre lo que lo resuelve', async ({ stage }) => {
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(Greeting, containsText('Admin')),
      Ensure.that(Guide, containsText('0 de 5 pasos listos')),
      // Ni ceros ni botones de lo que todavía no se puede hacer.
      Ensure.that(Today, isGone()),
      Ensure.that(NewTask, isGone()),
      Click.on(Link('Agregar propiedad')),
      Ensure.theUrl(/\/propiedades\?crear=1/),
      Ensure.that(AnyDialog, isVisible()),
      Open.url('/inicio'),
      Click.on(Link('Invitar a alguien')),
      Ensure.theUrl(/\/colaboradores\?invitar=1/),
      Ensure.that(AnyDialog, isVisible()),
      Open.url('/inicio'),
      Click.on(Link('Crear la lista')),
      Ensure.that(AnyDialog, isVisible()),
      Open.url('/inicio'),
      Click.on(Link('Agregar una reserva')),
      Ensure.theUrl(/\/reservas/),
    );
  });

  test('la guía avanza con lo que se hace, se puede guardar para después y al terminar se despide', async ({ stage }) => {
    const company = await stage.newCompany({ reservations: false });
    const property = await aProperty(stage, company.admin);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(Guide, containsText('1 de 4 pasos listos')),
      Ensure.that(Guide, containsText('Invita a tu equipo')),
      Click.on(Button('Ahora no')),
      Ensure.that(Guide, containsText('Siguiente paso: Invita a tu equipo')),
      Reload.thePage(),
      Ensure.that(Guide, containsText('Siguiente paso: Invita a tu equipo')),
      Click.on(Button(/Seguir con la guía/)),
      Ensure.that(Guide, containsText('1 de 4 pasos listos')),
      Ensure.that(PlaceUnit(property.name), isVisible()),
    );
  });

  test('con su primera propiedad ve el día en cero, sin datos inventados', async ({ stage }) => {
    const company = await stage.newCompany();
    await aProperty(stage, company.admin);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(Today, containsText('Hoy no hay tareas')),
      Ensure.that(Figure('0 incidencias'), isVisible()),
      Ensure.that(Figure('0 llegadas'), isVisible()),
      Ensure.that(Pending, containsText('Todo al día. No hay nada pendiente.')),
      Ensure.that(Upcoming, containsText('Nada programado en los próximos 30 días.')),
      Ensure.that(Text('limpiezas de muestra'), isGone()),
    );
  });

  test('a quien no puede crear nada se le dice a quién pedírselo', async ({ stage }) => {
    const company = await stage.newCompany();
    const cleaner = await stage.signedIn(await stage.newMember(company, 'cleaner', 'Limpieza'));
    await cleaner.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(Text('Aquí vas a ver tu día'), isVisible()),
      Ensure.that(Link('Agregar propiedad'), isGone()),
    );
  });

  test('sin el módulo de reservas no muestra llegadas que no existen', async ({ stage }) => {
    const company = await stage.newCompany({ reservations: false });
    await aProperty(stage, company.admin);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(Open.url('/inicio'), Ensure.that(Today, containsText('Hoy no hay tareas')), Ensure.that(Figure(/llegada/), isGone()));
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

  test('decir «yo la atiendo» marca la alerta y no la vuelve a pedir', async ({ stage }) => {
    const company = await stage.newCompany();
    const property = await aProperty(stage, company.admin);
    const asset = await aBrokenAsset(stage, company.admin, property);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(PendingTitle, containsText('1')),
      Click.on(AcknowledgeButton(asset.alert)),
      Ensure.that(Toast, containsText('el equipo ve que tú la atiendes')),
      Ensure.that(AcknowledgeButton(asset.alert), isGone()),
      Reload.thePage(),
      // Sigue abierta hasta resolverse, pero alguien ya la tiene: no se vuelve a pedir.
      Ensure.that(PendingTitle, containsText('1')),
      Ensure.that(Pending, containsText(asset.name)),
      Ensure.that(AcknowledgeButton(asset.alert), isGone()),
    );
  });

  test('desde el encabezado se reporta una incidencia o se crea una tarea', async ({ stage }) => {
    const company = await stage.newCompany();
    await aProperty(stage, company.admin);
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
