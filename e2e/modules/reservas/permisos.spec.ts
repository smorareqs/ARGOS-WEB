import { expect } from '@playwright/test';
import { Click, Ensure, Open, containsText, isGone, isVisible } from '@screenplay';
import { Button, Cast, Link, Tab, test, unique } from '@support';
import { aBooking, aHotel } from './data';
import { BookingsOf, Rejection } from './questions';
import { Visit } from './tasks';
import { Bar, BookingDrawer } from './ui';

test.describe('Reservas · permisos', () => {
  test('seguridad consulta las reservas pero no las crea, ni las cancela, ni ve canales o depósitos', async ({ stage }) => {
    const { company, api, property, direct } = await aHotel(stage);
    const name = unique('Huésped Visible');
    const booking = await aBooking(api, { propertyId: property.id, channelId: direct.id, from: 0, to: 3, deposit: 900, guest: { full_name: name } });
    // Seguridad solo ve lo de hoy: llegadas, salidas y quien está en casa.
    const later = await aBooking(api, { propertyId: property.id, channelId: direct.id, from: 8, to: 9 });
    const guard = await stage.signedIn(await stage.newMember(company, 'security'));

    await guard.attemptsTo(
      Visit.reservations(),
      Ensure.that(Bar(name), isVisible()),
      Ensure.eventually(BookingsOf(property.id), (it) => it.not.toContainEqual(expect.objectContaining({ id: later.id }))),
      Ensure.that(Button('Nueva reserva'), isGone()),
      Ensure.that(Button('Traer reservas ahora'), isGone()),
      Ensure.that(Tab('Canales'), isGone()),
      Click.on(Bar(name)),
      Ensure.that(BookingDrawer, containsText(booking.code)),
      Ensure.that(Button('Cancelar reserva').inside(BookingDrawer), isGone()),
      Ensure.that(Button('Editar').inside(BookingDrawer), isGone()),
      Ensure.that(Tab('Depósito').inside(BookingDrawer), isGone()),
      Ensure.that(BookingDrawer, containsText(name)),
      Ensure.eventually(Rejection(`/reservations/${booking.id}/cancel`, { reason: 'No debería' }), (it) => it.toBe(403)),
    );
  });

  test('limpieza no ve Reservas ni puede entrar por la dirección', async ({ stage }) => {
    const maria = await stage.signedIn(Cast.maria);
    await maria.attemptsTo(
      Open.url('/reservas'),
      Ensure.theUrl(/\/inicio/),
      Click.on(Button('Abrir menú')),
      Ensure.that(Link('Mantenimiento').first(), isVisible()),
      Ensure.that(Link('Reservas'), isGone()),
    );
  });
});
