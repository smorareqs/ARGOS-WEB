import { expect } from '@playwright/test';
import { Click, Ensure, Open, Question, Reload, containsText, isDisabled, isGone, isVisible } from '@screenplay';
import { API_URL, Button, Confirmation, ErrorMessage, Option, Stage, Tab, Text, Toast, dayFromToday, test, token, unique } from '@support';
import { Plan, aPricedPlan, owesAnInvoice, retire, subscription, subscriptionEnded } from './data';
import { ChoosePlan, CopyTheKey, CreateKey, DownloadTheInvoice, GoTo, Pay } from './tasks';
import { Banner, CurrentPlan, InvoiceLine, Invoices, KeyLine, NewKey, PlanCard, PlanPicker } from './ui';

test.describe('Plan y uso', () => {
  test('muestra el plan, lo que se usa y «—» mientras no haya precios', async ({ stage }) => {
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      GoTo.billing(),
      Ensure.that(CurrentPlan, containsText('Completo')),
      Ensure.that(CurrentPlan, containsText('En prueba')),
      Ensure.that(CurrentPlan, containsText('Precio —')),
      Ensure.that(CurrentPlan, containsText(/Propiedades\s*0 · sin límite/)),
      Ensure.that(CurrentPlan, containsText(/Personas con acceso\s*1 · sin límite/)),
      Ensure.that(Invoices, containsText('Todavía no hay facturas.')),
      Click.on(Button('Cambiar plan')),
      Ensure.that(PlanCard('Inicio'), containsText('Precio —')),
      Ensure.that(PlanCard('Operación'), containsText('Precio —')),
      Ensure.that(PlanCard('Completo'), containsText('Es tu plan actual.')),
      Ensure.that(PlanCard('Completo'), isDisabled()),
    );
  });

  test('al bajar de plan avisa qué módulos se apagan y no deja elegir uno donde no cabe', async ({ stage }) => {
    const company = await stage.newCompany();
    const api = stage.apiOf(company.admin);
    for (let i = 0; i < 9; i++) await api.post('/properties', { code: `L${i}${token()}`.slice(0, 12), name: `Casa ${i}`, type: 'house' });
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      GoTo.billing(),
      Click.on(Button('Cambiar plan')),
      Ensure.that(PlanCard('Inicio'), containsText('No alcanza: tienes 9 propiedades (permite 8)')),
      Ensure.that(PlanCard('Inicio'), isDisabled()),
      Click.on(PlanCard('Operación')),
      Ensure.that(PlanPicker, containsText(/Se apagan .*Chat con huéspedes/)),
      Click.on(Button('Cambiar a Operación')),
      Click.on(Button('Cambiar plan').inside(Confirmation)),
      Ensure.that(CurrentPlan, containsText('Operación')),
      Ensure.eventually(subscription(stage, company), (it) => it.toMatchObject({ plan_key: 'operacion' })),
      Reload.thePage(),
      Ensure.that(CurrentPlan, containsText(/Propiedades\s*9 de 25/)),
      Open.url('/chat'),
      Ensure.that(Option('Equipo'), isVisible()),
      Ensure.that(Option('Huéspedes'), isGone()),
    );
  });

  test('al cancelar con la suscripción al día, el plan dice cuándo termina', async ({ stage }) => {
    const company = await stage.newCompany();
    subscriptionEnded(company);
    await stage.apiOf(company.admin).post('/billing/checkout', { plan_key: 'completo' });
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      GoTo.billing(),
      Click.on(Button('Cancelar suscripción')),
      Click.on(Button('Cancelar al terminar').inside(Confirmation)),
      Ensure.that(Toast, containsText('la suscripción termina al cierre del período')),
      Reload.thePage(),
      Ensure.that(Button('Seguir con el plan'), isVisible()),
      Ensure.that(CurrentPlan, containsText('Termina el')),
      Ensure.eventually(subscription(stage, company), (it) => it.toMatchObject({ cancel_at_period_end: true, read_only: false })),
    );
  });

  test('al cancelar durante la prueba, el plan también dice cuándo termina', async ({ stage }) => {
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      GoTo.billing(),
      Click.on(Button('Cancelar suscripción')),
      Click.on(Button('Cancelar al terminar').inside(Confirmation)),
      Ensure.that(Toast, containsText('la suscripción termina al cierre del período')),
      Reload.thePage(),
      Ensure.that(Button('Seguir con el plan'), isVisible()),
      Ensure.that(CurrentPlan, containsText('Termina el')),
      Ensure.eventually(subscription(stage, company), (it) => it.toMatchObject({ cancel_at_period_end: true, read_only: false })),
    );
  });

  test('tras cancelar puede seguir con el plan', async ({ stage }) => {
    const company = await stage.newCompany();
    await stage.apiOf(company.admin).post('/billing/cancel');
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      GoTo.billing(),
      Click.on(Button('Seguir con el plan')),
      Ensure.that(Toast, containsText('Seguimos')),
      Ensure.eventually(subscription(stage, company), (it) => it.toMatchObject({ cancel_at_period_end: false })),
      Reload.thePage(),
      Ensure.that(Button('Cancelar suscripción'), isVisible()),
    );
  });

  test('con la suscripción terminada queda en solo lectura hasta elegir plan', async ({ stage }) => {
    const company = await stage.newCompany();
    subscriptionEnded(company);
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(Banner, containsText('La suscripción terminó')),
      GoTo.billing(),
      ChoosePlan('Completo', 'Cambiar plan'),
      Ensure.that(Banner, isGone()),
      Ensure.eventually(subscription(stage, company), (it) => it.toMatchObject({ status: 'active', read_only: false })),
    );
  });
});

test.describe('Facturas y pagos', () => {
  test('una factura vencida avisa arriba, se paga y su PDF se descarga', async ({ stage }) => {
    const company = await stage.newCompany();
    const debt = owesAnInvoice(company, 'past_due');
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(Banner, containsText('Pago vencido.')),
      GoTo.billing(),
      Ensure.that(InvoiceLine(debt.number), containsText('Vencida')),
      Ensure.that(Text(/sigue sin pagarse|venció el/), isVisible()),
      Pay(),
      Ensure.that(Toast, containsText(/Pago recibido/)),
      Ensure.that(InvoiceLine(debt.number), containsText('Pagada')),
      Ensure.that(Banner, isGone()),
      Ensure.that(Button(/^Pagar Q/), isGone()),
      DownloadTheInvoice(debt.number),
      Reload.thePage(),
      Ensure.that(InvoiceLine(debt.number), containsText('Pagada')),
      Ensure.that(CurrentPlan, containsText('Al día')),
    );
  });

  test('suspendida por falta de pago se puede consultar pero no cambiar, y al pagar vuelve', async ({ stage }) => {
    const company = await stage.newCompany();
    const debt = owesAnInvoice(company, 'suspended', 20);
    const admin = await stage.signedIn(company.admin);
    const key = unique('Sitio');
    await admin.attemptsTo(
      Open.url('/propiedades'),
      Ensure.that(Banner, containsText('Solo lectura.')),
      GoTo.integrations(),
      CreateKey(key),
      Ensure.that(ErrorMessage, containsText(/solo lectura|factura|pag/i)),
      Ensure.that(NewKey, isGone()),
    );
    await expect(
      stage.apiOf(company.admin).post('/properties', { code: `S${token()}`.slice(0, 12), name: 'No debe', type: 'house' }),
    ).rejects.toMatchObject({ status: 402 });
    await admin.attemptsTo(
      GoTo.billing(),
      Ensure.that(Text('Tu empresa está en solo lectura.'), isVisible()),
      Pay(),
      Ensure.that(Toast, containsText('Pago recibido')),
      Ensure.that(InvoiceLine(debt.number), containsText('Pagada')),
      Ensure.that(Banner, isGone()),
      GoTo.integrations(),
      CreateKey(key),
      Ensure.that(NewKey, isVisible()),
    );
  });

  test.describe('Con un plan que tiene precio', () => {
    let plan: Plan | undefined;
    let stageOfPlan: Stage | undefined;
    test.afterEach(async () => {
      if (plan && stageOfPlan) await retire(stageOfPlan, plan);
      plan = stageOfPlan = undefined;
    });

    test('cambiar a él cobra, deja la factura pagada y muestra el precio', async ({ stage }) => {
      const company = await stage.newCompany();
      plan = await aPricedPlan(stage);
      stageOfPlan = stage;
      const admin = await stage.signedIn(company.admin);
      await admin.attemptsTo(
        GoTo.billing(),
        Click.on(Button('Cambiar plan')),
        Ensure.that(PlanCard(plan.name), containsText(/Q\s?150\.00\s*\/mes/)),
        Click.on(Button('Cancelar').inside(PlanPicker)),
        ChoosePlan(plan.name, 'Cambiar y pagar'),
        Ensure.that(Toast, containsText(/Pago recibido.*150\.00/)),
        Ensure.that(CurrentPlan, containsText(plan.name)),
        Ensure.that(CurrentPlan, containsText(/Q\s?150\.00\/mes/)),
        Ensure.that(Invoices, containsText(/Q\s?150\.00/)),
        Ensure.that(Invoices, containsText('Pagada')),
        Ensure.eventually(subscription(stage, company), (it) => it.toMatchObject({ plan_key: plan!.key, status: 'active' })),
      );
    });
  });

  test('quien no administra la cuenta no ve la facturación ni puede pedirla', async ({ stage }) => {
    const company = await stage.newCompany();
    const supervisor = await stage.newMember(company, 'supervisor', 'Supervisora');
    const person = await stage.signedIn(supervisor);
    await person.attemptsTo(
      GoTo.billing(),
      Ensure.theUrl(/\/inicio$/),
      Ensure.that(Toast, containsText('No tienes acceso')),
      Ensure.that(Tab('Facturación'), isGone()),
    );
    await expect(stage.apiOf(supervisor).get('/billing/subscription')).rejects.toMatchObject({ status: 403 });
    await expect(stage.apiOf(supervisor).post('/api-keys', { name: 'Intrusa' })).rejects.toMatchObject({ status: 403 });
  });
});

test.describe('Claves para el sitio web', () => {
  test('se muestra una sola vez, sirve contra la API pública y al revocarla deja de servir', async ({ stage }) => {
    const company = await stage.newCompany();
    const code = `K${token()}`.toUpperCase().slice(0, 12);
    await stage.apiOf(company.admin).post('/properties', { code, name: 'Casa del sitio', type: 'house' });
    const admin = await stage.signedIn(company.admin);
    const name = unique('Pagina web');
    await admin.attemptsTo(
      GoTo.integrations(),
      CreateKey('x'),
      Ensure.that(ErrorMessage, containsText('Ponle un nombre')),
      Click.on(Button('Cancelar')),
      CreateKey(name),
      CopyTheKey(),
      Ensure.that(KeyLine(name), containsText('Todavía sin usar')),
    );
    const key = admin.recalls<string>('clave');
    await admin.attemptsTo(
      Ensure.eventually(booking(key, code, 10), (it) => it.toBe(201)),
      Reload.thePage(),
      Ensure.that(KeyLine(name), containsText('Último uso')),
      Ensure.that(NewKey, isGone()),
      Ensure.that(Text(key), isGone()),
      Click.on(Button(`Revocar ${name}`)),
      Click.on(Button('Revocar').inside(Confirmation)),
      Ensure.that(Toast, containsText(`Revocaste «${name}».`)),
      Ensure.that(Button(`Revocar ${name}`), isGone()),
      Ensure.eventually(booking(key, code, 20), (it) => it.toBe(401)),
      Reload.thePage(),
      Ensure.that(Text('Revocadas (1)'), isVisible()),
      Ensure.that(Button(`Revocar ${name}`), isGone()),
    );
  });
});

/** Reserva como la mandaría el sitio web del cliente; devuelve el estado HTTP. */
const booking = (key: string, property: string, inDays: number) =>
  Question.about('cómo responde la API pública con esa clave', async () => {
    const res = await fetch(`${API_URL}/public/reservations`, {
      method: 'POST',
      headers: { 'X-Api-Key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        property_code: property,
        check_in_date: dayFromToday(inDays),
        check_out_date: dayFromToday(inDays + 2),
        guest: { full_name: 'Visitante del sitio', email: `sitio.${token()}@pruebas.gt` },
      }),
    });
    return res.status;
  });
