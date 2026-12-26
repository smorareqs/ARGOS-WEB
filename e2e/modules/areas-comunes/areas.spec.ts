import { Click, Enter, Ensure, Hover, Open, Reload, containsText, hasValue, isGone, isVisible } from '@screenplay';
import { Button, Cast, Confirmation, ErrorMessage, Field, Link, Text, Toast, dayFromToday, test } from '@support';
import { aClub, bookByApi } from './data';
import { Bookings, TheArea } from './questions';
import { FillBooking, Visit } from './tasks';
import { AreaCard, BookDrawer, CancelBooking, Combo, ConfigDrawer, DayChip, PageText, Slot } from './ui';

test.describe('Áreas comunes', () => {
  test('se reserva un bloque para un huésped desde la agenda, queda guardado y se puede cancelar', async ({ stage }) => {
    const club = await aClub(stage);
    const admin = await stage.signedIn(club.company.admin);
    const guest = `${club.guest.name} · ${club.guest.property}`;

    await admin.attemptsTo(
      Visit.sharedAreas(),
      Ensure.that(AreaCard(club.area.name), containsText('08:00–20:00 · bloques de 60 min · hasta 6 personas')),
      Click.on(DayChip(/^Mañana/)),
      Click.on(Slot(club.area.name, 10)),
      Ensure.theUrl(/reservar=1/),
      Ensure.that(Combo('Hora').inside(BookDrawer), hasValue('10:00')),
      FillBooking({ start: '10:00', guest, people: 3 }),
      Ensure.that(Toast.withText('Reservado para'), isVisible()),
      Ensure.eventually(Bookings, (it) => it.toMatchObject([{ area_id: club.area.id, start: '10:00', people: 3, guest_name: club.guest.name }])),
      Reload.thePage(),
      Ensure.that(Text(club.guest.name), isVisible()),
      Ensure.that(AreaCard(club.area.name), containsText('1 de 12 bloques ese día')),
      Hover.over(Text(club.guest.name)),
      Click.on(CancelBooking(club.guest.name)),
      Click.on(Button('Cancelar reserva').inside(Confirmation)),
      Ensure.eventually(Bookings, (it) => it.toEqual([])),
      Ensure.that(Text(club.guest.name), isGone()),
    );
  });

  test('no deja pasar la capacidad del área ni el máximo de bloques por huésped', async ({ stage }) => {
    const club = await aClub(stage);
    await bookByApi(club, '09:00', 4);
    const admin = await stage.signedIn(club.company.admin);
    const guest = `${club.guest.name} · ${club.guest.property}`;
    stage.expectsProblem(/409|422/);

    await admin.attemptsTo(
      Visit.sharedAreas(),
      // El botón ya está mientras cargan las áreas, y así abierto el formulario queda vacío.
      Ensure.that(AreaCard(club.area.name), isVisible()),
      Click.on(Button('Reservar para un huésped')),
      FillBooking({ start: '09:00', guest, people: 3 }),
      Ensure.that(ErrorMessage.withText('Solo quedan 2 lugares en ese horario.'), isVisible()),
      Ensure.eventually(Bookings, (it) => it.toHaveLength(1)),
    );
    await bookByApi(club, '11:00', 1);
    await admin.attemptsTo(
      FillBooking({ start: '13:00', guest, people: 1 }),
      Ensure.that(ErrorMessage.withText('máximo 2'), isVisible()),
      Ensure.eventually(Bookings, (it) => it.toHaveLength(2)),
    );
  });

  test('si el huésped no está hospedado ese día, el formulario dice por qué no reserva', async ({ stage }) => {
    const club = await aClub(stage);
    const admin = await stage.signedIn(club.company.admin);
    stage.expectsProblem(/409|422/);

    await admin.attemptsTo(
      Visit.sharedAreas(),
      // El botón ya está mientras cargan las áreas, y así abierto el formulario queda vacío.
      Ensure.that(AreaCard(club.area.name), isVisible()),
      Click.on(Button('Reservar para un huésped')),
      FillBooking({ day: 4, start: '09:00', guest: `${club.guest.name} · ${club.guest.property}`, people: 1 }),
      Ensure.eventually(Bookings, (it) => it.toEqual([])),
      Ensure.that(Text('Elige un huésped que esté hospedado ese día.'), isVisible()),
    );
  });

  test('configurar un área: valida el horario y guarda los cambios', async ({ stage }) => {
    const club = await aClub(stage);
    const admin = await stage.signedIn(club.company.admin);
    stage.expectsProblem(/409|422/);

    await admin.attemptsTo(
      Visit.sharedAreas(),
      Click.on(Button('Configurar').inside(AreaCard(club.area.name))),
      Enter.theValue('07:00').into(Field('Cierra').inside(ConfigDrawer)),
      Click.on(Button('Guardar').inside(ConfigDrawer)),
      Ensure.that(ErrorMessage.withText('El cierre debe ser después de la apertura.'), isVisible()),
      Enter.theValue('22:00').into(Field('Cierra').inside(ConfigDrawer)),
      Enter.theValue(15).into(Field('Capacidad').inside(ConfigDrawer)),
      Enter.theValue('Sin vidrio en la piscina.').into(Field('Reglas').inside(ConfigDrawer)),
      Click.on(Button('Guardar').inside(ConfigDrawer)),
      Ensure.that(Toast.withText('actualizada.'), isVisible()),
      Ensure.eventually(TheArea(club.area.id), (it) => it.toMatchObject({ closes: '22:00', capacity: 15, rules: 'Sin vidrio en la piscina.' })),
      Reload.thePage(),
      Ensure.that(AreaCard(club.area.name), containsText('08:00–22:00 · bloques de 60 min · hasta 15 personas')),
    );
  });

  test('seguridad ve la agenda sin poder reservar ni configurar; limpieza no entra', async ({ stage }) => {
    const club = await aClub(stage);
    await bookByApi(club, '09:00', 2);
    const guard = await stage.signedIn(await stage.newMember(club.company, 'security'));

    await guard.attemptsTo(
      Visit.sharedAreas(`?dia=${dayFromToday(1)}`),
      Ensure.that(Text(club.guest.name), isVisible()),
      Ensure.that(Button('Reservar para un huésped'), isGone()),
      Ensure.that(Button('Configurar'), isGone()),
      Ensure.that(CancelBooking(club.guest.name), isGone()),
    );

    const maria = await stage.signedIn(Cast.maria);
    await maria.attemptsTo(Open.url('/areas-comunes'), Ensure.theUrl(/\/inicio/), Click.on(Button('Abrir menú')), Ensure.that(Link('Mantenimiento').first(), isVisible()), Ensure.that(Link('Áreas comunes'), isGone()));
  });

  test('las áreas sembradas de Garrent cargan con su agenda', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    await ana.attemptsTo(
      Visit.sharedAreas(),
      Ensure.that(AreaCard('Patio colonial'), isVisible()),
      Ensure.that(AreaCard('Piscina de la terraza'), isVisible()),
      Ensure.that(AreaCard('Salón social'), isVisible()),
      Ensure.that(PageText, containsText('Agenda')),
      Ensure.that(Text('No pudimos cargar las áreas'), isGone()),
    );
  });
});
