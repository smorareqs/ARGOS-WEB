import { Choose, Click, Ensure, Enter, Open, Reload, containsText, isDisabled, isGone, isVisible } from '@screenplay';
import { Button, Cast, Confirmation, ErrorMessage, Field, Link, Text, Toast, test, unique } from '@support';
import { aLot } from './data';
import { Assignments, Spaces } from './questions';
import { FillAssignment, Visit } from './tasks';
import { AddDrawer, AssignDrawer, Combo, SpaceDrawer, Spot } from './ui';

test.describe('Parqueos', () => {
  test('se asigna un espacio a una estancia con su placa y después se libera', async ({ stage }) => {
    const lot = await aLot(stage);
    const [space] = lot.spaces;
    const [stay] = lot.stays;
    const admin = await stage.signedIn(lot.company.admin);

    await admin.attemptsTo(
      Visit.parking(),
      Click.on(Spot('A-01, libre')),
      Ensure.theUrl(/espacio=/),
      Click.on(Button('Asignar a reserva').inside(SpaceDrawer)),
      FillAssignment({ reservation: stay.code, spaceId: space.id, plate: 'P123ABC' }),
      Ensure.that(Toast.withText('placa P123ABC'), isVisible()),
      Ensure.eventually(Assignments, (it) => it.toMatchObject([{ space_id: space.id, reservation_code: stay.code, plate: 'P123ABC' }])),
      Reload.thePage(),
      Click.on(Spot('A-01, ocupado por P123ABC')),
      Ensure.that(SpaceDrawer, containsText(stay.guest)),
      Click.on(Button('Liberar').inside(SpaceDrawer)),
      Click.on(Button('Liberar').inside(Confirmation)),
      Ensure.that(Toast.withText('Espacio liberado (P123ABC).'), isVisible()),
      Ensure.eventually(Assignments, (it) => it.toEqual([])),
      Reload.thePage(),
      Ensure.that(Spot('A-01, libre'), isVisible()),
    );
  });

  test('no acepta una placa mal escrita ni dos carros en el mismo espacio y fechas', async ({ stage }) => {
    const lot = await aLot(stage);
    const [space] = lot.spaces;
    const [first, second] = lot.stays;
    await lot.api.post('/parking/assignments', { space_id: space.id, reservation_code: first.code, plate: 'P111AAA' });
    const admin = await stage.signedIn(lot.company.admin);
    stage.expectsProblem(/409|422/);

    await admin.attemptsTo(
      Visit.parking(),
      Ensure.that(Spot('A-01, ocupado por P111AAA'), isVisible()),
      Click.on(Button('Asignar espacio')),
      Click.on(Button('Asignar').inside(AssignDrawer)),
      Ensure.that(ErrorMessage.withText('Elige una reserva.'), isVisible()),
      Ensure.that(ErrorMessage.withText('Escribe la placa.'), isVisible()),
      FillAssignment({ reservation: second.code, spaceId: lot.spaces[1].id, plate: 'AB' }),
      Ensure.that(ErrorMessage.withText('Escribe la placa como P123ABC.'), isVisible()),
      FillAssignment({ reservation: second.code, spaceId: space.id, plate: 'P222BBB' }),
      Ensure.that(ErrorMessage.withText('Ocupado por P111AAA'), isVisible()),
      Ensure.eventually(Assignments, (it) => it.toHaveLength(1)),
    );
  });

  test('bloquear un espacio lo saca de la asignación, y desbloquearlo lo devuelve', async ({ stage }) => {
    const lot = await aLot(stage);
    const admin = await stage.signedIn(lot.company.admin);

    await admin.attemptsTo(
      Visit.parking(`?espacio=${lot.spaces[1].id}`),
      Click.on(Button('Bloquear').inside(SpaceDrawer)),
      Ensure.that(Toast.withText('A-02 bloqueado.'), isVisible()),
      Ensure.that(Button('Asignar a reserva'), isGone()),
      Ensure.eventually(Spaces, (it) => it.toMatchObject([{ code: 'A-01', blocked: false }, { code: 'A-02', blocked: true }])),
      Reload.thePage(),
      Ensure.that(SpaceDrawer, containsText('Bloqueado')),
      Click.on(Button('Desbloquear').inside(SpaceDrawer)),
      Ensure.that(Toast.withText('disponible otra vez.'), isVisible()),
      Ensure.eventually(Spaces, (it) => it.toMatchObject([{ blocked: false }, { blocked: false }])),
    );
  });

  test('seguridad ve las placas pero no asigna, libera ni bloquea; limpieza no entra', async ({ stage }) => {
    const lot = await aLot(stage);
    await lot.api.post('/parking/assignments', { space_id: lot.spaces[0].id, reservation_code: lot.stays[0].code, plate: 'P333CCC' });
    const guard = await stage.signedIn(await stage.newMember(lot.company, 'security'));

    await guard.attemptsTo(
      Visit.parking(),
      Ensure.that(Spot('A-02, libre'), isVisible()),
      Ensure.that(Button('Asignar espacio'), isGone()),
      Ensure.that(Button('Agregar espacios'), isGone()),
      Click.on(Spot('A-01, ocupado por P333CCC')),
      Ensure.that(SpaceDrawer, containsText(lot.stays[0].guest)),
      Ensure.that(Button('Liberar'), isGone()),
      Ensure.that(Button('Bloquear'), isGone()),
    );

    const maria = await stage.signedIn(Cast.maria);
    await maria.attemptsTo(Open.url('/parqueos'), Ensure.theUrl(/\/inicio/));
  });

  test('con el módulo apagado (Garrent) no hay entrada en el menú ni se abre por la dirección', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);

    await ana.attemptsTo(
      Open.url('/inicio'),
      Click.on(Button('Abrir menú')),
      Ensure.that(Link('Reservas').first(), isVisible()),
      Ensure.that(Link('Parqueos'), isGone()),
      Visit.parking(),
      Ensure.theUrl(/\/inicio$/),
      Ensure.that(Toast.withText('Este módulo no está activo en tu empresa.'), isVisible()),
    );
  });

  test('una empresa sin espacios los agrega de una vez y ve cómo van a quedar', async ({ stage }) => {
    const company = await stage.newCompany();
    const building = await stage.apiOf(company.admin).post<{ id: string; name: string }>('/buildings', { name: unique('Torre') });
    const admin = await stage.signedIn(company.admin);

    await admin.attemptsTo(
      Visit.parking(),
      Ensure.that(Text('Cada carro en su lugar'), isVisible()),
      Click.on(Button('Agregar espacios')),
      Choose.option(building.name).from(Combo('¿Dónde está?').inside(AddDrawer)),
      Enter.theValue(6).into(Field('¿Cuántos son?').inside(AddDrawer)),
      Enter.theValue('B-').into(Field('Empiezan con').inside(AddDrawer)),
      Enter.theValue(3).into(Field('Desde el').inside(AddDrawer)),
      Ensure.that(AddDrawer, containsText('B-08')),
      Click.on(Button('Agregar 6 espacios').inside(AddDrawer)),
      Ensure.that(Toast.withText('6 espacios agregados.'), isVisible()),
      Ensure.eventually(Spaces, (it) => it.toHaveLength(6)),
      Ensure.that(Spot('B-03, libre'), isVisible()),
      Ensure.that(Spot('B-08, libre'), isVisible()),
    );
  });

  test('un espacio ocupado no se quita; al liberarlo sí, y se puede deshacer', async ({ stage }) => {
    const lot = await aLot(stage);
    const [space] = lot.spaces;
    await lot.api.post('/parking/assignments', { space_id: space.id, reservation_code: lot.stays[0].code, plate: 'P444DDD' });
    const admin = await stage.signedIn(lot.company.admin);

    await admin.attemptsTo(
      Visit.parking(`?espacio=${space.id}`),
      Ensure.that(SpaceDrawer, containsText('Primero libera el vehículo que tiene asignado.')),
      Ensure.that(Button('Quitar').inside(SpaceDrawer), isDisabled()),
      Click.on(Button('Liberar').inside(SpaceDrawer)),
      Click.on(Button('Liberar').inside(Confirmation)),
      Click.on(Button('Quitar').inside(SpaceDrawer)),
      Ensure.that(Toast.withText('A-01 quitado del plano.'), isVisible()),
      Ensure.that(Spot('A-01, libre'), isGone()),
      Ensure.eventually(Spaces, (it) => it.toMatchObject([{ code: 'A-02' }])),
      Click.on(Button('Deshacer')),
      Ensure.that(Spot('A-01, libre'), isVisible()),
    );
  });
});
