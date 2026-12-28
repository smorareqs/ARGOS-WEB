import { CallTheApi, Click, Ensure, Interaction, Open, Reload, containsText, hasAttribute, hasCount, isGone, isVisible } from '@screenplay';
import { Cast, Toast, test } from '@support';
import { twoFailures } from './data';
import { TheAlertStatus } from './questions';
import { Acknowledge, AlertCard, Alerts, AssetDrawer, Resolve, Severity, Status, Summary, TypeCard, View } from './ui';

test.describe('Alertas', () => {
  test('lista lo pendiente y filtra por gravedad y por tipo, con el filtro en la dirección', async ({ stage }) => {
    const company = await stage.newCompany();
    const { broken, worn } = await twoFailures(stage, company.admin);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/alertas'),
      Ensure.that(Alerts, hasCount(2)),
      Ensure.that(Summary, containsText(/2\s*alertas pendientes/)),
      Ensure.that(TypeCard('Activos con falla'), containsText('2')),
      Click.on(Severity('Alta')),
      Ensure.theUrl(/sev=high/),
      Ensure.that(Alerts, hasCount(1)),
      Ensure.that(AlertCard(broken.name), isVisible()),
      Reload.thePage(),
      Ensure.that(Severity('Alta'), hasAttribute('aria-checked', 'true')),
      Ensure.that(AlertCard(worn.name), isGone()),
      Click.on(Severity('Todas')),
      Click.on(TypeCard('Activos con falla')),
      Ensure.theUrl(/tipo=asset_failure/),
      Ensure.that(TypeCard('Activos con falla'), hasAttribute('aria-pressed', 'true')),
      Ensure.that(Alerts, hasCount(2)),
      // Solo salen los tipos que tienen algo: una fila de ceros no le sirve a nadie.
      Ensure.that(TypeCard('Poco inventario'), isGone()),
    );
  });

  test('decir «yo la atiendo» y resolver quedan guardados con quién lo hizo', async ({ stage }) => {
    const company = await stage.newCompany();
    const { broken } = await twoFailures(stage, company.admin);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/alertas'),
      Click.on(Acknowledge.inside(AlertCard(broken.name))),
      Ensure.that(Toast, containsText('el equipo ve que tú la atiendes')),
      Reload.thePage(),
      Ensure.that(AlertCard(broken.name), containsText(`La atiende ${company.admin.name}`)),
      Ensure.that(Acknowledge.inside(AlertCard(broken.name)), isGone()),
      Ensure.eventually(TheAlertStatus(broken.message), (it) => it.toBe('acknowledged')),
      Click.on(Resolve.inside(AlertCard(broken.name))),
      Ensure.that(Toast, containsText('Alerta resuelta.')),
      Ensure.that(Alerts, hasCount(1)),
      Click.on(Status('Resueltas')),
      Ensure.theUrl(/estado=resolved/),
      Reload.thePage(),
      Ensure.that(AlertCard(broken.name), containsText(`La resolvió ${company.admin.name}`)),
      Ensure.that(Resolve, isGone()),
      Ensure.eventually(TheAlertStatus(broken.message), (it) => it.toBe('resolved')),
    );
  });

  test('cuando se corrige la causa, la alerta se resuelve sola', async ({ stage }) => {
    const company = await stage.newCompany();
    const { broken } = await twoFailures(stage, company.admin);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/alertas'),
      Ensure.that(AlertCard(broken.name), isVisible()),
      Interaction.where('marca el activo como operativo', async (actor) => {
        await CallTheApi.as(actor).patch(`/assets/${broken.id}`, { status: 'operational' });
      }),
      Reload.thePage(),
      Ensure.that(Alerts, hasCount(1)),
      Click.on(Status('Resueltas')),
      Ensure.that(AlertCard(broken.name), containsText('Se resolvió sola')),
    );
  });

  test('«Ver» lleva a lo que causó la alerta', async ({ stage }) => {
    const company = await stage.newCompany();
    const { broken } = await twoFailures(stage, company.admin);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/alertas'),
      Click.on(View.inside(AlertCard(broken.name))),
      Ensure.theUrl(new RegExp(`/mantenimiento\\?tab=activos&activo=${broken.id}`)),
      Ensure.that(AssetDrawer, containsText(broken.name)),
    );
  });

  test('quien solo puede verlas no tiene cómo atenderlas ni resolverlas', async ({ stage }) => {
    const sofia = await stage.signedIn(Cast.sofia);
    await sofia.attemptsTo(
      Open.url('/alertas?estado=all'),
      Ensure.that(Alerts.first(), isVisible()),
      Ensure.that(Acknowledge, hasCount(0)),
      Ensure.that(Resolve, hasCount(0)),
    );
  });
});
