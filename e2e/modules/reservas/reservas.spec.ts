import { Choose, Click, Enter, Ensure, Reload, containsText, hasAttribute, isGone, isVisible } from '@screenplay';
import { Button, Cast, Confirmation, Field, Tab, Text, Toast, dayFromToday, test, token, unique } from '@support';
import { aBooking, aHotel, aProperty, labelOf, stay } from './data';
import { BookingsOf, MailTo, Rejection, TheBooking } from './questions';
import { FillBooking, GoTo, Submit, Visit } from './tasks';
import { Bar, BookingDrawer, Box, Cell, Choice, Combo, EditBookingDrawer, NewBookingDrawer, SearchBox } from './ui';

test.describe('Reservas', () => {
  test('se crea una reserva con huésped nuevo, queda confirmada, en el calendario, en la lista y con su correo', async ({ stage }) => {
    const { company, property } = await aHotel(stage);
    const admin = await stage.signedIn(company.admin);
    const name = unique('Marta Solís');
    const email = `marta.${token()}@pruebas.gt`;

    await admin.attemptsTo(
      Visit.reservations(),
      Click.on(Button('Nueva reserva')),
      FillBooking({ property: labelOf(property), from: dayFromToday(3), to: dayFromToday(6), name, email, deposit: 750 }),
      Submit,
      Ensure.that(Toast.withText('creada y confirmada'), isVisible()),
      Ensure.eventually(BookingsOf(property.id), (it) =>
        it.toMatchObject([{ guest_name: name, guest_email: email, status: 'confirmed', deposit_amount: 750, check_in_date: dayFromToday(3), check_out_date: dayFromToday(6) }]),
      ),
      Ensure.eventually(MailTo(email), (it) => it.toBeGreaterThan(0)),
      Visit.reservations(),
      Ensure.that(Bar(name), isVisible()),
      Click.on(Bar(name)),
      Ensure.theUrl(/ver=/),
      Reload.thePage(),
      Ensure.that(BookingDrawer, containsText(name)),
      Ensure.that(BookingDrawer, containsText('3 noches')),
      Visit.reservations('?tab=lista'),
      Ensure.that(Cell(name), containsText(property.code)),
    );
  });

  test('no permite dos reservas que se cruzan en la misma propiedad, pero sí una que entra el día en que sale la otra', async ({ stage }) => {
    const { company, api, property, direct } = await aHotel(stage);
    const first = await aBooking(api, { propertyId: property.id, channelId: direct.id, from: 5, to: 9 });
    const admin = await stage.signedIn(company.admin);
    stage.expectsProblem(/409|422/);
    const other = unique('Pedro Cruce');

    await admin.attemptsTo(
      Visit.reservations(),
      Click.on(Button('Nueva reserva')),
      FillBooking({ property: labelOf(property), from: dayFromToday(7), to: dayFromToday(11), name: other }),
      Ensure.that(NewBookingDrawer, containsText(`Se cruza con ${first.code}`)),
      Submit,
      Ensure.eventually(BookingsOf(property.id), (it) => it.toHaveLength(1)),
      Ensure.eventually(Rejection('/reservations', stay({ propertyId: property.id, channelId: direct.id, from: 4, to: 6 })), (it) => it.toBe(422)),
      Enter.theValue(dayFromToday(9)).into(Field('Entrada').inside(NewBookingDrawer)),
      Ensure.that(Text(`Se cruza con ${first.code}`), isGone()),
      Submit,
      Ensure.that(Toast.withText('creada y confirmada'), isVisible()),
      Ensure.eventually(BookingsOf(property.id), (it) => it.toHaveLength(2)),
    );
  });

  test('editar las fechas y cancelar con motivo libera el calendario', async ({ stage }) => {
    const { company, api, property, direct } = await aHotel(stage);
    const booking = await aBooking(api, { propertyId: property.id, channelId: direct.id, from: 10, to: 13 });
    const admin = await stage.signedIn(company.admin);

    await admin.attemptsTo(
      Visit.booking(booking.id),
      Click.on(Button('Editar').inside(BookingDrawer)),
      Enter.theValue(dayFromToday(15)).into(Field('Salida').inside(EditBookingDrawer)),
      Click.on(Button('Guardar cambios')),
      Ensure.that(Toast.withText('Reserva actualizada.'), isVisible()),
      Ensure.eventually(TheBooking(booking.id), (it) => it.toMatchObject({ check_out_date: dayFromToday(15) })),
      Visit.booking(booking.id),
      Ensure.that(BookingDrawer, containsText('5 noches')),
      Click.on(Button('Cancelar').inside(BookingDrawer)),
      Click.on(Button('Lo pidió el huésped').inside(Confirmation)),
      Click.on(Button('Cancelar reserva').inside(Confirmation)),
      Ensure.eventually(TheBooking(booking.id), (it) => it.toMatchObject({ status: 'cancelled' })),
      Reload.thePage(),
      Ensure.that(BookingDrawer, containsText('Motivo: Lo pidió el huésped')),
      Ensure.that(Button('Registrar check-in').inside(BookingDrawer), isGone()),
      Visit.reservations('?tab=lista&estado=cancelled'),
      Ensure.that(Cell(booking.code), isVisible()),
      Ensure.eventually(Rejection('/reservations', stay({ propertyId: property.id, channelId: direct.id, from: 10, to: 13 })), (it) => it.toBe(0)),
    );
  });

  test('una reserva «por completar» no se confirma sin huésped principal', async ({ stage }) => {
    const { company, property } = await aHotel(stage);
    const admin = await stage.signedIn(company.admin);
    const name = unique('Lucía Tarde');

    await admin.attemptsTo(
      Visit.reservations(),
      Click.on(Button('Nueva reserva')),
      Choose.option(labelOf(property)).from(Combo('Propiedad').inside(NewBookingDrawer)),
      Click.on(Choice('Por completar').inside(NewBookingDrawer)),
      Submit,
      Ensure.that(Toast.withText('creada por confirmar'), isVisible()),
      Ensure.eventually(BookingsOf(property.id), (it) => it.toMatchObject([{ status: 'pending', guest_name: null }])),
    );
    await admin.attemptsTo(
      Visit.reservations('?tab=lista'),
      Click.on(Cell(property.code)),
      Click.on(Button('Confirmar').inside(BookingDrawer)),
      Ensure.that(Confirmation, containsText('Falta el huésped')),
      Click.on(Button('Entendido').inside(Confirmation)),
      GoTo('Huéspedes'),
      Click.on(Button('Agregar huésped').inside(BookingDrawer)),
      Enter.theValue(name).into(Box('Nombre del huésped').inside(BookingDrawer)),
      Click.on(Button('Agregar').inside(BookingDrawer)),
      Ensure.that(BookingDrawer, containsText('Principal')),
      Click.on(Button('Confirmar').inside(BookingDrawer)),
      Click.on(Button('Confirmar').inside(Confirmation)),
      Ensure.eventually(BookingsOf(property.id), (it) => it.toMatchObject([{ status: 'confirmed', guest_name: name }])),
    );
  });

  test('la pestaña, el filtro de estado y la semana del calendario viven en la URL; se busca por huésped', async ({ stage }) => {
    const { company, api, property, direct } = await aHotel(stage);
    const second = await aProperty(api, 'Apartamento');
    const here = unique('Ana Busca');
    const past = unique('Rosa Ayer');
    await aBooking(api, { propertyId: property.id, channelId: direct.id, from: 2, to: 4, guest: { full_name: here } });
    await aBooking(api, { propertyId: second.id, channelId: direct.id, from: -6, to: -2, guest: { full_name: past } });
    const admin = await stage.signedIn(company.admin);

    await admin.attemptsTo(
      Visit.reservations(),
      Ensure.that(Bar(here), isVisible()),
      Click.on(Button('Semana siguiente')),
      Ensure.theUrl(/desde=7/),
      Reload.thePage(),
      Ensure.that(Bar(here), isGone()),
      Click.on(Button('Hoy')),
      Ensure.that(Bar(here), isVisible()),
      Click.on(Tab('Reservas')),
      Ensure.theUrl(/tab=lista/),
      Ensure.that(Cell(here), isVisible()),
      Ensure.that(Cell(past), isGone()),
      Click.on(Choice(/^Pasadas/)),
      Ensure.theUrl(/estado=past/),
      Reload.thePage(),
      Ensure.that(Choice(/^Pasadas/), hasAttribute('aria-checked', 'true')),
      Ensure.that(Cell(past), isVisible()),
      Ensure.that(Cell(here), isGone()),
      Click.on(Choice(/^Próximas/)),
      Enter.theValue('nadie se llama así').into(SearchBox('Buscar reservas')),
      Ensure.that(Cell(here), isGone()),
      Enter.theValue(here).into(SearchBox('Buscar reservas')),
      Ensure.that(Cell(here), isVisible()),
    );
  });

  test('las pantallas cargan con los datos sembrados de Garrent', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    await ana.attemptsTo(
      Visit.reservations(),
      Ensure.that(Button('Nueva reserva'), isVisible()),
      Click.on(Tab('Huéspedes')),
      Ensure.that(SearchBox('Buscar huéspedes'), isVisible()),
      Click.on(Tab('Canales e iCal')),
      Ensure.that(Button('Agregar calendario'), isVisible()),
      Click.on(Tab('Calendario')),
      Ensure.that(Button('Semana siguiente'), isVisible()),
      Click.on(Button('Sincronizar iCal')),
      Ensure.that(Text('No pudimos cargar las reservas'), isGone()),
    );
  });
});
