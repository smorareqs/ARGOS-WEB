import { Click, Enter, Ensure, Reload, containsText, isGone, isVisible } from '@screenplay';
import { Button, Confirmation, Field, Text, Toast, test, token, unique } from '@support';
import { aBooking, aDpi, aHotel, attachIdPhoto } from './data';
import { TheBooking } from './questions';
import { GoTo, RegisterGuest, Visit } from './tasks';
import { BookingDrawer, Choice } from './ui';

test.describe('Reservas · una estancia completa', () => {
  test('el check-in exige el registro con fotos y el depósito recibido; luego entra', async ({ stage }) => {
    const { company, api, property, direct } = await aHotel(stage);
    const name = unique('Julio Llega');
    const booking = await aBooking(api, { propertyId: property.id, channelId: direct.id, from: 0, to: 3, deposit: 500, guest: { full_name: name } });
    const admin = await stage.signedIn(company.admin);
    stage.expectsProblem(/409|422/);

    await admin.attemptsTo(
      Visit.booking(booking.id),
      Ensure.that(BookingDrawer, containsText('Falta correo')),
      Click.on(Button('Registrar check-in').inside(BookingDrawer)),
      Ensure.that(Text(/Faltan datos de huéspedes para el check-in/).first(), isVisible()),
      Visit.booking(booking.id),
      RegisterGuest({ email: `julio.${token()}@pruebas.gt`, dpi: aDpi() }),
      Ensure.that(Toast.withText('Registro guardado.'), isVisible()),
      Ensure.that(BookingDrawer, containsText('Registro completo')),
      Click.on(Button('Registrar check-in').inside(BookingDrawer)),
      Ensure.that(Text('Registra el depósito antes del check-in.').first(), isVisible()),
      Ensure.eventually(TheBooking(booking.id), (it) => it.toMatchObject({ status: 'confirmed' })),
      GoTo('Depósito'),
      Ensure.that(BookingDrawer, containsText('El check-in pide el depósito recibido.')),
      Click.on(Button('Registrar').inside(BookingDrawer)),
      Ensure.that(Toast.withText('Depósito registrado.'), isVisible()),
      Ensure.eventually(TheBooking(booking.id), (it) => it.toMatchObject({ deposit_status: 'received' })),
      Click.on(Button('Registrar check-in').inside(BookingDrawer)),
      Ensure.eventually(TheBooking(booking.id), (it) => it.toMatchObject({ status: 'checked_in' })),
      Reload.thePage(),
      Ensure.that(Button('Registrar check-out').inside(BookingDrawer), isVisible()),
      Ensure.that(Button('Cancelar reserva').inside(BookingDrawer), isGone()),
    );
  });

  test('tras el check-out, la inspección con cargo retiene parte del depósito y se devuelve el resto', async ({ stage }) => {
    const { company, api, property, direct } = await aHotel(stage);
    const booking = await aBooking(api, { propertyId: property.id, channelId: direct.id, from: 0, to: 2, deposit: 600, guest: { full_name: unique('Elsa Sale'), email: `elsa.${token()}@pruebas.gt` } });
    const detail = await api.get<{ guests: { id: string }[] }>(`/reservations/${booking.id}`);
    const guest = detail.guests[0].id;
    await api.patch(`/guests/${guest}`, { document_type: 'dpi', document_number: aDpi() });
    for (const kind of ['id_front', 'id_back'] as const) await attachIdPhoto(api, guest, kind);
    await api.post(`/reservations/${booking.id}/deposit/transactions`, { type: 'received', amount: 600, method: 'cash' });
    await api.post(`/reservations/${booking.id}/check-in`);
    const admin = await stage.signedIn(company.admin);

    await admin.attemptsTo(
      Visit.booking(booking.id),
      Click.on(Button('Registrar check-out').inside(BookingDrawer)),
      Click.on(Button('Registrar check-out').inside(Confirmation)),
      Ensure.eventually(TheBooking(booking.id), (it) => it.toMatchObject({ status: 'checked_out' })),
      GoTo('Depósito'),
      Ensure.that(BookingDrawer, containsText('primero registra la inspección de salida')),
      Ensure.that(Choice('Devolver').inside(BookingDrawer), isGone()),
      GoTo('Inspecciones'),
      Click.on(Button('Registrar inspección').inside(BookingDrawer)),
      Enter.theValue('Quedó una silla rota').into(Field('Notas').inside(BookingDrawer)),
      Click.on(Button('Registrar inspección').inside(BookingDrawer)),
      Click.on(Button('Agregar hallazgo').inside(BookingDrawer)),
      Enter.theValue('Comedor').into(Field('Área').inside(BookingDrawer)),
      Enter.theValue(150).into(Field('Costo (Q)').inside(BookingDrawer)),
      Enter.theValue('Silla con una pata rota').into(Field('Qué se encontró').inside(BookingDrawer)),
      Click.on(Button('Agregar hallazgo').inside(BookingDrawer)),
      Ensure.that(BookingDrawer, containsText('Silla con una pata rota')),
      GoTo('Depósito'),
      Click.on(Choice('Retener').inside(BookingDrawer)),
      Click.on(Button('Registrar').inside(BookingDrawer)),
      Ensure.that(Toast.withText('registrad'), isVisible()),
      Click.on(Choice('Devolver').inside(BookingDrawer)),
      Click.on(Button('Registrar').inside(BookingDrawer)),
      Ensure.that(Toast.withText('Devolución registrada.'), isVisible()),
      Ensure.eventually(TheBooking(booking.id), (it) => it.toMatchObject({ deposit_status: 'retained_partial' })),
      Reload.thePage(),
      GoTo('Depósito'),
      Ensure.that(BookingDrawer, containsText(/Q\s?450\.00/)),
      Ensure.that(BookingDrawer, containsText(/Q\s?150\.00/)),
      GoTo('Historial'),
      Ensure.that(BookingDrawer, containsText('check-out')),
    );
  });
});
