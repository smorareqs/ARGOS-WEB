import { expect } from '@playwright/test';
import { Choose, Click, Ensure, Enter, Question, Reload, containsText, isFocused, isGone, isVisible } from '@screenplay';
import { Button, Cast, Confirmation, Field, Option, Row, Stage, Text, Toast, test, token, unique } from '@support';
import { owesAnInvoice } from '../facturacion/data';
import { Console, DownloadFromPanel } from './tasks';
import { AuditCompany, AuditEntries, EditPlanPanel, InvoicesPanel, NewPlanPanel, PlanCard, TrialPanel, TrialPlan } from './ui';

const planByKey = (stage: Stage, key: string) =>
  Question.about(`el plan ${key}`, async () => {
    const page = await stage.apiOf(Cast.paula).get<{ items: { id: string; key: string; price_monthly: number | null; is_active: boolean }[] }>('/platform/plans');
    return page.items.find((p) => p.key === key) ?? null;
  });

const subscriptionOf = (stage: Stage, tenantId: string) =>
  Question.about('su suscripción', async () => {
    const page = await stage.apiOf(Cast.paula).get<{ items: { tenant_id: string; plan_key: string; status: string }[] }>('/platform/subscriptions');
    return page.items.find((s) => s.tenant_id === tenantId) ?? null;
  });

test.describe('Planes', () => {
  let key: string | undefined;
  let owner: Stage | undefined;
  /** Los planes son de toda la plataforma: el de la prueba no puede quedar a la venta. */
  test.afterEach(async () => {
    if (key && owner) {
      const page = await owner.apiOf(Cast.paula).get<{ items: { id: string; key: string }[] }>('/platform/plans');
      const plan = page.items.find((p) => p.key === key);
      if (plan) await owner.apiOf(Cast.paula).patch(`/platform/plans/${plan.id}`, { is_active: false, remove_prices: true });
    }
    key = owner = undefined;
  });

  test('crea un plan sin precio, le pone precio, se lo quita y deja de ofrecerlo', async ({ stage }) => {
    const paula = await stage.signedIn(Cast.paula);
    owner = stage;
    key = `e2e_${token()}`;
    const name = unique('Plan prueba');
    await paula.attemptsTo(
      Console.plans(),
      Click.on(Button('Nuevo plan')),
      Enter.theValue('Con Mayúsculas').into(Field('Clave').inside(NewPlanPanel)),
      Click.on(Button('Crear plan')),
      Ensure.that(NewPlanPanel, containsText('Minúsculas, números y guion bajo (2 a 32).')),
      Ensure.that(NewPlanPanel, containsText('Ponle un nombre.')),
      Enter.theValue(key).into(Field('Clave').inside(NewPlanPanel)),
      Enter.theValue(name).into(Field('Nombre').inside(NewPlanPanel)),
      Click.on(Button('Crear plan')),
      Ensure.that(PlanCard(name), containsText('—')),
      Ensure.that(PlanCard(name), containsText('Precio por definir')),
      Ensure.that(PlanCard(name), containsText('Ninguna empresa lo usa')),
      Reload.thePage(),
      Click.on(PlanCard(name)),
      Enter.theValue(100).into(Field('Precio mensual (Q)').inside(EditPlanPanel)),
      Click.on(Button('Guardar')),
      Ensure.that(EditPlanPanel, containsText('Escribe los dos precios o deja los dos vacíos.')),
      Enter.theValue(1000).into(Field('Precio anual (Q)').inside(EditPlanPanel)),
      Click.on(Button('Guardar')),
      Ensure.that(PlanCard(name), containsText(/Q\s?100/)),
      Ensure.eventually(planByKey(stage, key), (it) => it.toMatchObject({ price_monthly: 100 })),
      Click.on(PlanCard(name)),
      // El panel toma el foco al abrirse; borrar un campo antes de eso se pierde.
      Ensure.that(EditPlanPanel, isFocused()),
      Enter.theValue('').into(Field('Precio mensual (Q)').inside(EditPlanPanel)),
      Enter.theValue('').into(Field('Precio anual (Q)').inside(EditPlanPanel)),
      Click.on(Text('Se ofrece a las empresas')),
      Click.on(Button('Guardar')),
      Ensure.that(PlanCard(name), containsText('No se ofrece')),
      Reload.thePage(),
      Ensure.that(PlanCard(name), containsText('Precio por definir')),
      Ensure.that(PlanCard(name), containsText('No se ofrece')),
      Ensure.eventually(planByKey(stage, key), (it) => it.toMatchObject({ price_monthly: null, is_active: false })),
    );
  });
});

test.describe('Suscripciones', () => {
  test('da una prueba con otro plan, y no de 0 días', async ({ stage }) => {
    const company = await stage.newCompany();
    const paula = await stage.signedIn(Cast.paula);
    const row = Row(company.name);
    await paula.attemptsTo(
      Console.subscriptions(),
      Ensure.that(row, containsText('En prueba')),
      Click.on(Button('Prueba').inside(row)),
      Enter.theValue(0).into(Field('Días de prueba').inside(TrialPanel)),
      Click.on(Button('Dar prueba').inside(TrialPanel)),
      Ensure.that(Toast, containsText('La prueba dura de 1 a 90 días.')),
      Enter.theValue(45).into(Field('Días de prueba').inside(TrialPanel)),
      Choose.option('Operación').from(TrialPlan),
      Click.on(Button('Dar prueba').inside(TrialPanel)),
      Ensure.that(Toast.withText('queda en prueba'), containsText(`${company.name} queda en prueba 45 días.`)),
      Reload.thePage(),
      Ensure.that(row, containsText('Operación')),
      Ensure.that(row, containsText('Prueba hasta')),
      Ensure.eventually(subscriptionOf(stage, company.id), (it) => it.toMatchObject({ plan_key: 'operacion', status: 'trialing' })),
    );
  });

  test('ve la factura de una suspendida, la descarga y la reactiva', async ({ stage }) => {
    const company = await stage.newCompany();
    const debt = owesAnInvoice(company, 'suspended', 20);
    const paula = await stage.signedIn(Cast.paula);
    const row = Row(company.name);
    await paula.attemptsTo(
      Console.subscriptions(),
      Click.on(Option('Suspendidas')),
      Ensure.that(row, containsText('Suspendida')),
      Ensure.that(row, containsText(/Q\s?224/)),
      Click.on(Button('Facturas').inside(row)),
      Ensure.that(InvoicesPanel, containsText(debt.number)),
      DownloadFromPanel(debt.number),
      Click.on(Button('Cerrar panel')),
      Click.on(Button('Reactivar').inside(row)),
      Click.on(Button('Reactivar').inside(Confirmation)),
      Ensure.that(Toast, containsText(`${company.name} vuelve a operar.`)),
      Ensure.that(row, isGone()),
      Click.on(Option('Al día')),
      Ensure.that(row, containsText('Al día')),
      Ensure.eventually(subscriptionOf(stage, company.id), (it) => it.toMatchObject({ status: 'active' })),
    );
    await expect(
      stage.apiOf(company.admin).post('/properties', { code: `R${token()}`.slice(0, 12), name: 'Ya puede', type: 'house' }),
    ).resolves.toBeTruthy();
  });
});

test.describe('Bitácora de plataforma', () => {
  test('cuenta el alta, la suspensión y la reactivación de una empresa, filtrando por ella', async ({ stage }) => {
    const company = await stage.newCompany();
    const api = stage.apiOf(Cast.paula);
    await api.patch(`/platform/tenants/${company.id}`, { is_active: false });
    await api.patch(`/platform/tenants/${company.id}`, { is_active: true });
    const paula = await stage.signedIn(Cast.paula);
    await paula.attemptsTo(
      Console.audit(),
      Choose.option(company.name).from(AuditCompany),
      Ensure.that(AuditEntries.withText('Alta de empresa'), containsText(company.admin.email)),
      Ensure.that(AuditEntries.withText('Empresa suspendida'), isVisible()),
      Ensure.that(AuditEntries.withText('Empresa reactivada'), isVisible()),
      Click.on(Option('Suspensiones')),
      Ensure.that(AuditEntries.withText('Empresa suspendida'), isVisible()),
      Ensure.that(AuditEntries.withText('Alta de empresa'), isGone()),
    );
  });

  test('los movimientos de suscripción se leen en español y los de planes no se atribuyen a una empresa borrada', async ({ stage }) => {
    const company = await stage.newCompany();
    const api = stage.apiOf(Cast.paula);
    await api.post(`/platform/tenants/${company.id}/trial`, { days: 10 });
    const plan = await api.post<{ id: string }>('/platform/plans', {
      key: `e2e_${token()}`, name: unique('Plan bitacora'), limits: { max_properties: null, max_users: null, features: [] },
    });
    await api.patch(`/platform/plans/${plan.id}`, { is_active: false });
    const paula = await stage.signedIn(Cast.paula);
    await paula.attemptsTo(
      Console.audit(),
      Ensure.that(AuditEntries.first(), isVisible()),
      Ensure.that(Text('Empresa eliminada').first(), isGone()),
      Choose.option(company.name).from(AuditCompany),
      Ensure.that(AuditEntries.withText('Alta de empresa'), isVisible()),
      Ensure.that(Text(/billing\./).first(), isGone()),
    );
  });
});
