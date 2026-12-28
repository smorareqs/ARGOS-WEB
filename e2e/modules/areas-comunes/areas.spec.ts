import { Choose, Click, Enter, Ensure, Hover, Open, Reload, containsText, hasValue, isGone, isVisible } from '@screenplay';
import { Button, Cast, Confirmation, ErrorMessage, Field, Link, Text, Toast, dayFromToday, test, unique } from '@support';
import { aClub, bookByApi } from './data';
import { Bookings, TheArea } from './questions';
import { FillBooking, Visit } from './tasks';
import { AreaCard, BookDrawer, CancelBooking, Combo, DayChip, EditDrawer, NewAreaDrawer, PageText, Slot } from './ui';

test.describe('Áreas comunes', () => {
  test('se reserva un bloque para un huésped desde la agenda, queda guardado y se puede cancelar', async ({ stage }) => {
    const club = await aClub(stage);
    const admin = await stage.signedIn(club.company.admin);
    const guest = `${club.guest.name} · ${club.guest.property}`;

    await admin.attemptsTo(
      Visit.sharedAreas(),
      Ensure.that(AreaCard(club.area.name), containsText('08:00 a 20:00 · 6 personas')),
      Click.on(DayChip(/^Mañana/)),
      Click.on(Slot(club.area.name, 10)),
      Ensure.theUrl(/reservar=1/),
      Ensure.that(Combo('Hora').inside(BookDrawer), hasValue('10:00')),
      FillBooking({ start: '10:00', guest, people: 3 }),
      Ensure.that(Toast.withText('Reservado para'), isVisible()),
      Ensure.eventually(Bookings, (it) => it.toMatchObject([{ area_id: club.area.id, start: '10:00', people: 3, guest_name: club.guest.name }])),
      Reload.thePage(),
      Ensure.that(Text(club.guest.name), isVisible()),
      Ensure.that(AreaCard(club.area.name), containsText('1 de 12 horarios reservados ese día')),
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

  test('editar un área: valida el horario, dice la regla en una frase y guarda los cambios', async ({ stage }) => {
    const club = await aClub(stage);
    const admin = await stage.signedIn(club.company.admin);

    await admin.attemptsTo(
      Visit.sharedAreas(),
      Click.on(Button('Editar').inside(AreaCard(club.area.name))),
      Enter.theValue('07:00').into(Field('Cierra').inside(EditDrawer)),
      Click.on(Button('Guardar cambios').inside(EditDrawer)),
      Ensure.that(ErrorMessage.withText('Tiene que cerrar después de abrir'), isVisible()),
      Enter.theValue('22:00').into(Field('Cierra').inside(EditDrawer)),
      Enter.theValue(15).into(Field('¿Cuántas personas caben?').inside(EditDrawer)),
      Ensure.that(EditDrawer, containsText('Un huésped puede reservar 1 hora entre las 08:00 y las 22:00, hasta 2 veces al día. Caben 15 personas a la vez.')),
      Enter.theValue('Sin vidrio en la piscina.').into(Field('Reglas').inside(EditDrawer)),
      Click.on(Button('Guardar cambios').inside(EditDrawer)),
      Ensure.that(Toast.withText('Cambios guardados en'), isVisible()),
      Ensure.eventually(TheArea(club.area.id), (it) => it.toMatchObject({ closes: '22:00', capacity: 15, rules: 'Sin vidrio en la piscina.' })),
      Reload.thePage(),
      Ensure.that(AreaCard(club.area.name), containsText('08:00 a 22:00 · 15 personas')),
    );
  });

  test('seguridad ve la agenda sin poder reservar ni cambiar las áreas; limpieza no entra', async ({ stage }) => {
    const club = await aClub(stage);
    await bookByApi(club, '09:00', 2);
    const guard = await stage.signedIn(await stage.newMember(club.company, 'security'));

    await guard.attemptsTo(
      Visit.sharedAreas(`?dia=${dayFromToday(1)}`),
      Ensure.that(Text(club.guest.name), isVisible()),
      Ensure.that(Button('Reservar para un huésped'), isGone()),
      Ensure.that(Button('Editar'), isGone()),
      Ensure.that(Button('Nueva área'), isGone()),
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

  test('una empresa sin áreas crea la primera sola: elige qué es y dónde está, y ya se puede reservar', async ({ stage }) => {
    const company = await stage.newCompany();
    const building = await stage.apiOf(company.admin).post<{ id: string; name: string }>('/buildings', { name: unique('Torre') });
    await stage.apiOf(company.admin).post('/buildings', { name: unique('Anexo') });
    const admin = await stage.signedIn(company.admin);

    await admin.attemptsTo(
      Visit.sharedAreas(),
      Ensure.that(PageText, containsText('Tu piscina o tu salón, sin choques')),
      Ensure.that(Button('Reservar para un huésped'), isGone()),
      Click.on(Button('Agregar un área')),
      Click.on(Text('Salón').inside(NewAreaDrawer)),
      Ensure.that(Field('Nombre').inside(NewAreaDrawer), hasValue('Salón')),
      Click.on(Button('Crear área').inside(NewAreaDrawer)),
      Ensure.that(ErrorMessage.withText('Elige dónde está.'), isVisible()),
      Choose.option(building.name).from(Combo('¿Dónde está?').inside(NewAreaDrawer)),
      Click.on(Button('Crear área').inside(NewAreaDrawer)),
      Ensure.that(Toast.withText('Salón ya se puede reservar.'), isVisible()),
      Ensure.that(AreaCard('Salón'), containsText(building.name)),
      Reload.thePage(),
      Ensure.that(AreaCard('Salón'), isVisible()),
      Ensure.that(PageText, containsText('Agenda')),
    );
  });

  test('cerrar un área un tiempo la saca de la agenda, y se puede volver a abrir', async ({ stage }) => {
    const club = await aClub(stage);
    const admin = await stage.signedIn(club.company.admin);

    await admin.attemptsTo(
      Visit.sharedAreas(),
      Click.on(Button('Cerrar un tiempo').inside(AreaCard(club.area.name))),
      Ensure.that(Toast.withText('ya no se puede reservar'), isVisible()),
      Ensure.that(AreaCard(club.area.name), containsText('Nadie la puede reservar hasta que la abras.')),
      Ensure.that(Slot(club.area.name, 10), isGone()),
      Ensure.eventually(TheArea(club.area.id), (it) => it.toMatchObject({ active: false })),
      Click.on(Button('Abrir otra vez').inside(AreaCard(club.area.name))),
      Ensure.that(Toast.withText('abierta otra vez'), isVisible()),
      Ensure.that(Slot(club.area.name, 10), isVisible()),
    );
  });
});
