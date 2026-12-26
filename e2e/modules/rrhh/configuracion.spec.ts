import { Choose, Click, Enter, Ensure, Reload, containsText, hasValue, isGone, isVisible } from '@screenplay';
import { Button, Cast, Field, Tab, Toast, dayFromToday, test } from '@support';
import { anOffice } from './data';
import { Saved } from './questions';
import { GoToHr } from './tasks';

test.describe('RRHH · configuración de nómina', () => {
  test('guarda los parámetros y el siguiente cálculo los usa', async ({ stage }) => {
    const office = await anOffice(stage);
    const api = stage.apiOf(office.company.admin);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('configuracion'),
      Ensure.that(Field('IGSS laboral (%)'), hasValue('4.83')),
      Enter.theValue(5).into(Field('IGSS laboral (%)')),
      Enter.theValue(300).into(Field('Bonificación incentivo (Q al mes)')),
      Choose.option('Junio').from(Field('Mes del Bono 14')),
      Click.on(Button('Guardar configuración')),
      Ensure.that(Toast, containsText(/guardad/i)),
      Reload.thePage(),
      Ensure.that(Field('IGSS laboral (%)'), hasValue('5')),
      Ensure.that(Field('Bonificación incentivo (Q al mes)'), hasValue('300')),
      Ensure.eventually(Saved('la configuración', (a) => a.get('/payroll/settings')), (it) =>
        it.toMatchObject({ igss_employee_rate: 0.05, incentive_bonus_monthly: 300, bonus14_month: 6 }),
      ),
    );
    const end = dayFromToday(-Number(dayFromToday(0).slice(8)));
    const period = await api.post<{ id: string }>('/payroll/periods', { kind: 'monthly', period_start: `${end.slice(0, 7)}-01`, period_end: end });
    const computed = await api.post<{ entries: { incentive_bonus_amount: number; igss_employee: number; base_amount: number }[] }>(`/payroll/periods/${period.id}/compute`);
    await admin.attemptsTo(
      Ensure.eventually(Saved('la línea calculada', async () => computed.entries[0]), (it) =>
        it.toMatchObject({ base_amount: 3500, incentive_bonus_amount: 300, igss_employee: 175 }),
      ),
    );
  });

  test('el supervisor no ve la configuración de nómina', async ({ stage }) => {
    const jorge = await stage.signedIn(Cast.jorge);
    await jorge.attemptsTo(
      GoToHr('configuracion'),
      Ensure.that(Tab('Solicitudes'), isVisible()),
      Ensure.that(Tab('Configuración'), isGone()),
      Ensure.that(Button('Guardar configuración'), isGone()),
    );
  });
});
