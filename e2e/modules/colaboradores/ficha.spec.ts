import { Click, Ensure, Enter, Reload, Target, containsText, hasCount, hasValue, isChecked, isDisabled, isGone, isVisible } from '@screenplay';
import { Button, Field, Option, Tab, Toast, dayFromToday, test, unique } from '@support';
import { aCompany, memberByEmail } from './data';
import { TheEmployee } from './questions';
import { Visit } from './tasks';
import { AssignedProperty, DayRow, PageBody, PickerOption, ProfileHeader, TimeField } from './ui';

const OnPayroll = Target.the('casilla «En planilla»').by((s) => s.getByRole('checkbox', { name: /En planilla/ }));
const PayrollLabel = Target.the('«En planilla»').by((s) => s.getByText('En planilla (IGSS y prestaciones)'));

async function aWorker(stage: Parameters<typeof aCompany>[0]) {
  const world = await aCompany(stage);
  const account = await stage.newMember(world.company, 'cleaner');
  const member = await memberByEmail(world.api, world.company.id, account.email);
  return { ...world, account, member };
}

test.describe('Colaboradores: ficha', () => {
  test('la ficha laboral se crea con sus datos, valida y se edita', async ({ stage }) => {
    const { admin, member } = await aWorker(stage);

    await admin.attemptsTo(
      Visit.member(member.id, 'laboral'),
      Ensure.that(PageBody, containsText('aún no tiene ficha laboral')),
      Click.on(Button('Crear ficha laboral')),
      Ensure.that(PageBody, containsText('Escribe la tarifa (0 o más).')),
      Enter.theValue('Colaboradora de limpieza').into(Field('Puesto')),
      Enter.theValue(dayFromToday(-30)).into(Field('Ingreso')),
      Enter.theValue('123').into(Field('Número')),
      Enter.theValue('165').into(Field('Tarifa')),
      Click.on(Button('Crear ficha laboral')),
      Ensure.that(PageBody, containsText(/DPI|13/)),
      Enter.theValue('2547896540101').into(Field('Número')),
      Click.on(PayrollLabel),
      Ensure.that(OnPayroll, isChecked()),
      Enter.theValue('Rosa Ramos').into(Field('Contacto')),
      Enter.theValue('+502 5555 1234').into(Field('Teléfono')),
      Click.on(Button('Crear ficha laboral')),
      Ensure.that(Toast, containsText('Ficha laboral creada.')),
      Reload.thePage(),
      Ensure.that(Field('Puesto'), hasValue('Colaboradora de limpieza')),
      Ensure.that(Field('Tarifa'), hasValue('165')),
      Ensure.that(OnPayroll, isChecked()),
      Ensure.that(ProfileHeader, containsText('Colaboradora de limpieza')),
      Ensure.eventually(TheEmployee(member.user_id), (it) =>
        it.toMatchObject({ pay_rate: 165, on_payroll: true, emergency_phone: '+502 5555 1234' }),
      ),
      Click.on(Option('Mensual fijo')),
      Enter.theValue('3500').into(Field('Tarifa')),
      Click.on(Button('Guardar ficha')),
      Ensure.that(Toast.withText('Ficha laboral guardada.'), isVisible()),
      Click.on(Tab('Perfil')),
      Ensure.that(PageBody, containsText('3,500.00 al mes')),
      Ensure.eventually(TheEmployee(member.user_id), (it) => it.toMatchObject({ pay_type: 'fixed_monthly', pay_rate: 3500 })),
    );
  });

  test('el horario semanal avisa de bloques cruzados y se guarda', async ({ stage }) => {
    const { admin, api, member } = await aWorker(stage);
    await admin.attemptsTo(
      Visit.member(member.id, 'horario'),
      Ensure.that(PageBody, containsText('Primero, la ficha laboral')),
    );
    await api.post('/employees', {
      user_id: member.user_id, position: unique('Puesto'), hire_date: dayFromToday(-10), pay_type: 'per_day', pay_rate: 100,
      termination_date: null, document_type: null, document_number: null, igss_number: null, nit: null, on_payroll: false,
      emergency_name: null, emergency_phone: null, emergency_relation: null, notes: null,
    });

    await admin.attemptsTo(
      Reload.thePage(),
      Ensure.that(Button('Guardar horario'), isDisabled()),
      Click.on(Button('Bloque').inside(DayRow('Lunes'))),
      Ensure.that(TimeField('Lunes', 'inicio'), hasValue('07:00')),
      Enter.theValue('06:00').into(TimeField('Lunes', 'fin')),
      Ensure.that(PageBody, containsText('cada bloque debe terminar después de empezar')),
      Ensure.that(Button('Guardar horario'), isDisabled()),
      Enter.theValue('12:00').into(TimeField('Lunes', 'fin')),
      Click.on(Button('Bloque').inside(DayRow('Lunes'))),
      Enter.theValue('11:00').into(TimeField('Lunes', 'inicio', 2)),
      Ensure.that(PageBody, containsText('hay bloques que se cruzan')),
      Ensure.that(Button('Guardar horario'), isDisabled()),
      Enter.theValue('13:00').into(TimeField('Lunes', 'inicio', 2)),
      Enter.theValue('17:00').into(TimeField('Lunes', 'fin', 2)),
      Click.on(Button('Copiar el lunes de martes a viernes')),
      Ensure.that(PageBody, containsText('45 horas por semana')),
      Click.on(Button('Guardar horario')),
      Ensure.that(Toast, containsText('Horario guardado.')),
      Reload.thePage(),
      Ensure.that(TimeField('Viernes', 'fin', 2), hasValue('17:00')),
      Ensure.that(TimeField('Sábado', 'inicio'), hasCount(0)),
      Ensure.eventually(TheEmployee(member.user_id), (it) => it.toHaveProperty('schedule.length', 10)),
    );
  });

  test('las propiedades se asignan desde la ficha de la persona', async ({ stage }) => {
    const { admin, api, member } = await aWorker(stage);
    const code = `F-${Date.now().toString(36)}`.toUpperCase();
    await api.post('/properties', { code, name: unique('Asignable'), type: 'house' });

    await admin.attemptsTo(
      Visit.member(member.id, 'propiedades'),
      Ensure.that(PageBody, containsText('Todavía no tiene propiedades asignadas')),
      Click.on(PickerOption(code)),
      Click.on(Button('Guardar')),
      Ensure.that(Toast, containsText('Propiedades asignadas guardadas.')),
      Reload.thePage(),
      Ensure.that(AssignedProperty(code), isVisible()),
      Ensure.that(Tab('Propiedades'), containsText('1')),
      Click.on(PickerOption(code)),
      Click.on(Button('Guardar')),
      Ensure.that(Toast.withText('Propiedades asignadas guardadas.'), isVisible()),
      Reload.thePage(),
      Ensure.that(AssignedProperty(code), isGone()),
    );
  });
});
