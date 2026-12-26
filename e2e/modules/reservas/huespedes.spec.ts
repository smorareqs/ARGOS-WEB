import { Click, Enter, Ensure, Reload, containsText, isDisabled, isVisible } from '@screenplay';
import { Button, ErrorMessage, Field, Tab, Text, Toast, dayFromToday, test, unique } from '@support';
import { aBooking, aDpi, aHotel, labelOf } from './data';
import { BookingsOf, GuestsMatching } from './questions';
import { FillBooking, Submit, Visit } from './tasks';
import { Box, Cell, GuestDrawer, NewBookingDrawer, Result, SearchBox } from './ui';

test.describe('Reservas · huéspedes', () => {
  test('un huésped con el mismo documento no se duplica: la segunda reserva lo reutiliza', async ({ stage }) => {
    const { company, api, property, direct } = await aHotel(stage);
    const dpi = aDpi();
    const name = unique('Carla Vuelve');
    await aBooking(api, { propertyId: property.id, channelId: direct.id, from: 2, to: 4, guest: { full_name: name, document_type: 'dpi', document_number: dpi } });
    const admin = await stage.signedIn(company.admin);

    await admin.attemptsTo(
      Visit.reservations(),
      Click.on(Button('Nueva reserva')),
      FillBooking({ property: labelOf(property), from: dayFromToday(10), to: dayFromToday(12), name, document: dpi }),
      Submit,
      Ensure.that(Toast.withText('creada y confirmada'), isVisible()),
      Ensure.eventually(BookingsOf(property.id), (it) => it.toHaveLength(2)),
      Ensure.eventually(GuestsMatching(dpi), (it) => it.toHaveLength(1)),
    );
  });

  test('editar un huésped: valida el DPI, rechaza el documento de otro y guarda lo correcto', async ({ stage }) => {
    const { company, api } = await aHotel(stage);
    const taken = aDpi();
    await api.post('/guests', { full_name: unique('Dueño del DPI'), document_type: 'dpi', document_number: taken });
    const name = unique('Mario Edita');
    await api.post('/guests', { full_name: name });
    const admin = await stage.signedIn(company.admin);
    const mine = aDpi();
    stage.expectsProblem(/409|422/);

    await admin.attemptsTo(
      Visit.reservations('?tab=huespedes'),
      Enter.theValue(name).into(SearchBox('Buscar huéspedes')),
      Click.on(Cell(name)),
      Click.on(Button('Editar').inside(GuestDrawer)),
      Enter.theValue('12345').into(Field('Número').inside(GuestDrawer)),
      Click.on(Button('Guardar').inside(GuestDrawer)),
      Ensure.that(ErrorMessage.withText('El número de documento no es válido.'), isVisible()),
      Enter.theValue(taken).into(Field('Número').inside(GuestDrawer)),
      Click.on(Button('Guardar').inside(GuestDrawer)),
      Ensure.that(Text('Ya hay un huésped con ese documento.').first(), isVisible()),
      Enter.theValue(mine).into(Field('Número').inside(GuestDrawer)),
      Enter.theValue('5555-1234').into(Field('Teléfono').inside(GuestDrawer)),
      Click.on(Button('Guardar').inside(GuestDrawer)),
      Ensure.eventually(GuestsMatching(name), (it) => it.toMatchObject([{ document_number: mine }])),
      Reload.thePage(),
      Ensure.that(GuestDrawer, containsText(mine)),
      Ensure.that(GuestDrawer, containsText('5555-1234')),
    );
  });

  test('a quien está en lista negra no se le puede reservar', async ({ stage }) => {
    const { company, api } = await aHotel(stage);
    const name = unique('Vetado Pérez');
    await api.post('/guests', { full_name: name });
    const admin = await stage.signedIn(company.admin);

    await admin.attemptsTo(
      Visit.reservations('?tab=huespedes'),
      Click.on(Cell(name)),
      Click.on(Button('Editar').inside(GuestDrawer)),
      Click.on(Text('En lista negra').inside(GuestDrawer)),
      Enter.theValue('Dañó el apartamento').into(Box('Motivo de la lista negra').inside(GuestDrawer)),
      Click.on(Button('Guardar').inside(GuestDrawer)),
    );
    await admin.attemptsTo(
      Ensure.eventually(GuestsMatching(name), (it) => it.toMatchObject([{ blacklisted: true }])),
      Visit.reservations('?tab=huespedes'),
      Ensure.that(Cell(name), containsText('Lista negra')),
      Click.on(Tab('Calendario')),
      Click.on(Button('Nueva reserva')),
      Click.on(Text('Buscar').inside(NewBookingDrawer)),
      Enter.theValue(name).into(SearchBox('Buscar huésped').inside(NewBookingDrawer)),
      Ensure.that(Result(name).inside(NewBookingDrawer), isDisabled()),
      Ensure.that(Result(name).inside(NewBookingDrawer), containsText('Lista negra')),
    );
  });
});
