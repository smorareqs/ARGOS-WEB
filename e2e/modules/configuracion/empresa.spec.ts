import { Choose, Click, Ensure, Enter, Interaction, Reload, containsText, hasValue, isDisabled, isGone, isVisible } from '@screenplay';
import { Button, Cast, Field, Toast, test, unique } from '@support';
import { aCompany } from './data';
import { SavingSettingsAnswers, TheSettings } from './questions';
import { OpenTheMenu, Visit } from './tasks';
import { MessageBox, NavLink, PageHeader, Section } from './ui';

const Details = Section('Datos de la empresa');
const Stay = Section('Horario de la estancia');
const Message = Section('Mensaje al huésped');
const Modules = Section('Módulos');

test.describe('Configuración: empresa', () => {
  test('los datos de la empresa se editan por filas y quedan guardados', async ({ stage }) => {
    const { company, admin } = await aCompany(stage);
    const name = unique('Renombrada');

    await admin.attemptsTo(
      Visit.settings(),
      Ensure.that(Details, containsText(company.name)),
      Click.on(Button('Editar nombre')),
      Enter.theValue('A').into(Field('Nombre').inside(Details)),
      Ensure.that(Button('Guardar').inside(Details), isDisabled()),
      Enter.theValue(name).into(Field('Nombre').inside(Details)),
      Click.on(Button('Guardar').inside(Details)),
      Ensure.that(Toast, containsText('Cambios guardados.')),
      Click.on(Button('Agregar razón social y nit')),
      Enter.theValue('Inmobiliaria de Prueba, S.A.').into(Field('Razón social').inside(Details)),
      Enter.theValue('1234567-8').into(Field('NIT').inside(Details)),
      Click.on(Button('Guardar').inside(Details)),
      Ensure.that(Details, containsText('Inmobiliaria de Prueba, S.A. · 1234567-8')),
      Click.on(Button('Editar zona horaria y moneda')),
      Choose.option('Panamá (UTC−5)').from(Field('Zona horaria').inside(Details)),
      Choose.option('Dólar (US$)').from(Field('Moneda').inside(Details)),
      Click.on(Button('Guardar').inside(Details)),
      Ensure.that(Details, containsText('Panamá (UTC−5) · Dólar (US$)')),
      Reload.thePage(),
      Ensure.that(Details, containsText(name)),
      Ensure.that(Details, containsText('Panamá (UTC−5) · Dólar (US$)')),
      Ensure.eventually(TheSettings(company.id), (it) =>
        it.toMatchObject({ name, legal_name: 'Inmobiliaria de Prueba, S.A.', nit: '1234567-8', timezone: 'America/Panama', currency: 'USD' }),
      ),
    );
  });

  test('el horario de la estancia no deja entrar antes de que salga el huésped anterior', async ({ stage }) => {
    const { company, admin } = await aCompany(stage);

    await admin.attemptsTo(
      Visit.settings(),
      Click.on(Button('Editar').inside(Stay)),
      Enter.theValue('12:00').into(Field('Salida').inside(Stay)),
      Enter.theValue('11:00').into(Field('Entrada').inside(Stay)),
      Ensure.that(Stay, containsText('La entrada debe ser después de la salida')),
      Ensure.that(Button('Guardar').inside(Stay), isDisabled()),
      Enter.theValue('16:30').into(Field('Entrada').inside(Stay)),
      Choose.option('1 h antes').from(Field('Aviso a seguridad').inside(Stay)),
      Ensure.that(Stay, containsText('4 h 30 min')),
      Click.on(Button('Guardar').inside(Stay)),
      Ensure.that(Toast, containsText('Cambios guardados.')),
      Reload.thePage(),
      Ensure.that(Stay, containsText('16:30')),
      Ensure.that(Stay, containsText('11:00 aviso a seguridad')),
      Ensure.eventually(TheSettings(company.id), (it) =>
        it.toMatchObject({ checkout_time: '12:00', checkin_time: '16:30', checkout_alarm_minutes: 60 }),
      ),
    );
  });

  test('el mensaje al huésped se escribe con variables y se ve con el ejemplo', async ({ stage }) => {
    const { company, admin } = await aCompany(stage);

    await admin.attemptsTo(
      Visit.settings(),
      Click.on(Button(/^(Escribir|Editar) mensaje$/).inside(Message)),
      Enter.theValue('Hola ').into(MessageBox),
      Click.on(Button('Nombre').inside(Message)),
      Ensure.that(MessageBox, hasValue('Hola {{huesped}}')),
      Ensure.that(Message, containsText('Hola Ana')),
      Click.on(Button('Guardar').inside(Message)),
      Ensure.that(Toast, containsText('Cambios guardados.')),
      Reload.thePage(),
      Ensure.that(Message, containsText('Hola Ana')),
      Ensure.eventually(TheSettings(company.id), (it) => it.toMatchObject({ guest_instructions: 'Hola {{huesped}}' })),
    );
  });

  test('los módulos apagados no salen en el menú, y al encenderlos aparecen', async ({ stage }) => {
    const { company, admin } = await aCompany(stage, { parking: false, shared_areas: false, reservations: false });
    const turnOnParking = Interaction.where('pide a ARGOS que encienda Parqueos', async () => {
      await stage.apiOf(Cast.paula).patch(`/platform/tenants/${company.id}`, {
        features: { reservations: false, parking: true, shared_areas: false, guest_chat: true, payroll: true, smart_locks: true },
      });
    });

    await admin.attemptsTo(
      Visit.settings(),
      Ensure.that(PageHeader, containsText('3 de 6')),
      Ensure.that(Modules, containsText(/Parqueos\s*(No está en tu plan|Sin activar|Incluido, falta activarlo)/)),
      Ensure.that(Message, isGone()),
      OpenTheMenu(),
      Ensure.that(NavLink('Propiedades'), isVisible()),
      Ensure.that(NavLink('Parqueos'), isGone()),
      Ensure.that(NavLink('Reservas'), isGone()),
      Ensure.that(NavLink('Áreas comunes'), isGone()),
      turnOnParking,
      Reload.thePage(),
      Ensure.that(Modules, containsText('Espacios, placas y avisos')),
      OpenTheMenu(),
      Click.on(NavLink('Parqueos')),
      Ensure.theUrl(/\/parqueos/),
    );
  });

  test('quien no administra la empresa no ve Configuración ni puede cambiarla', async ({ stage }) => {
    const { company } = await aCompany(stage);
    for (const role of ['supervisor', 'cleaner']) {
      const person = await stage.signedIn(await stage.newMember(company, role));
      await person.attemptsTo(
        Visit.settings(),
        Ensure.theUrl(/\/inicio$/),
        Ensure.that(Toast, containsText('No tienes acceso a esa sección.')),
        OpenTheMenu(),
        Ensure.that(NavLink('Inicio'), isVisible()),
        Ensure.that(NavLink('Configuración'), isGone()),
        Ensure.eventually(SavingSettingsAnswers(company.id), (it) => it.toBe(403)),
      );
    }
  });
});
