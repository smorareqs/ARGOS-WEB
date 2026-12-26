import { expect } from '@playwright/test';
import { Click, Enter, Ensure, Expectation, Target, containsText, hasCount, isChecked, isGone, isVisible } from '@screenplay';
import { Account, Button, Cast, Drawer, Field, Option, Stage, Text, Toast, dayFromToday, test, unique } from '@support';
import { anOffice } from './data';
import { Saved } from './questions';
import { GoToHr, PickReason } from './tasks';
import { Card } from './ui';

const Request = Drawer('Solicitud');
const WithPay = Target.the('casilla «Con goce de salario»').by((s) => s.getByRole('checkbox'));
const isUnchecked = (): Expectation => ({ description: 'está sin marcar', check: (l) => expect(l).not.toBeChecked() });

/**
 * Permiso personal pedido por la propia persona, en un día que nadie más usa.
 * La API solo lo acepta en días con turno y libres: si ese no sirve, se prueba el siguiente.
 */
async function aLeave(stage: Stage, who: Account) {
  const note = unique('Trámite personal');
  const api = stage.apiOf(who);
  const from = 60 + Math.floor(Math.random() * 900);
  for (let offset = from; ; offset++) {
    const date = dayFromToday(offset);
    try {
      const made = await api.post<{ id: string }>('/hr/requests', { type: 'leave', starts_on: date, leave_reason: 'personal', note });
      return { id: made.id, note, date };
    } catch (error) {
      // El elenco es compartido: otra prueba pudo pedir ya ese mismo día.
      if (offset > from + 14 || !/no hay días con turno|Se cruza con otra solicitud/.test(String(error))) throw error;
    }
  }
}

const TheStatus = (id: string) => Saved('el estado de la solicitud', async (api) => (await api.get<{ status: string }>(`/hr/requests/${id}`)).status);

test.describe('RRHH · solicitudes', () => {
  test('aprueba una solicitud desde la lista', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const leave = await aLeave(stage, person.account);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('solicitudes'),
      Click.on(Button('Aprobar').inside(Card(leave.note))),
      Ensure.that(Toast, containsText('Aprobaste la solicitud')),
      Ensure.that(Card(leave.note), hasCount(0)),
      Ensure.eventually(TheStatus(leave.id), (it) => it.toBe('approved')),
      Click.on(Option('Aprobadas')),
      Ensure.that(Card(leave.note), containsText('Aprobada')),
    );
  });

  test('rechaza una solicitud desde su ficha, con motivo', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const leave = await aLeave(stage, person.account);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('solicitudes'),
      Click.on(Card(leave.note)),
      Ensure.theUrl(new RegExp(`solicitud=${leave.id}`)),
      Click.on(Button('Rechazar').inside(Request)),
      PickReason('Falta la constancia', 'Rechazar'),
      Ensure.that(Toast, containsText('Rechazaste la solicitud')),
      Ensure.eventually(TheStatus(leave.id), (it) => it.toBe('rejected')),
    );
  });

  test('aprueba desde la ficha un permiso personal dándole goce de salario, con nota', async ({ stage }) => {
    const office = await anOffice(stage);
    const [person] = office.people;
    const leave = await aLeave(stage, person.account);
    const admin = await stage.signedIn(office.company.admin);
    await admin.attemptsTo(
      GoToHr('solicitudes', `&solicitud=${leave.id}`),
      Ensure.that(WithPay.inside(Request), isUnchecked()),
      Click.on(Text('Con goce de salario').inside(Request)),
      Ensure.that(WithPay.inside(Request), isChecked()),
      Enter.theValue('Se le paga el día').into(Field('Nota para el colaborador').inside(Request)),
      Click.on(Button('Aprobar').inside(Request)),
      Ensure.that(Request, isGone()),
      Ensure.eventually(Saved('la decisión', (api) => api.get(`/hr/requests/${leave.id}`)), (it) =>
        it.toMatchObject({ status: 'approved', with_pay: true, decision_note: 'Se le paga el día' }),
      ),
    );
  });

  test('el ama de llaves solo ve y decide las solicitudes de limpieza', async ({ stage }) => {
    const cleaning = await aLeave(stage, Cast.maria);
    const maintenance = await aLeave(stage, Cast.luis);
    const elena = await stage.signedIn(Cast.elena);
    await elena.attemptsTo(
      GoToHr('solicitudes'),
      Ensure.that(Card(cleaning.note), isVisible()),
      Ensure.that(Card(maintenance.note), hasCount(0)),
      Click.on(Button('Aprobar').inside(Card(cleaning.note))),
      Ensure.eventually(TheStatus(cleaning.id), (it) => it.toBe('approved')),
    );
  });

  test('el jefe de mantenimiento solo ve y decide las solicitudes de mantenimiento', async ({ stage }) => {
    const cleaning = await aLeave(stage, Cast.maria);
    const maintenance = await aLeave(stage, Cast.luis);
    const mario = await stage.signedIn(Cast.mario);
    await mario.attemptsTo(
      GoToHr('solicitudes'),
      Ensure.that(Card(maintenance.note), isVisible()),
      Ensure.that(Card(cleaning.note), hasCount(0)),
      Click.on(Button('Rechazar').inside(Card(maintenance.note))),
      PickReason('Se cruza con la temporada alta', 'Rechazar'),
      Ensure.eventually(TheStatus(maintenance.id), (it) => it.toBe('rejected')),
    );
  });
});
