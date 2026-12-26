import { Click, Ensure, Open, Reload, containsText, hasCount, isGone, isVisible } from '@screenplay';
import { Button, Confirmation, ErrorMessage, MenuItem, Row, Tab, Toast, test } from '@support';
import { aCompany, memberByEmail } from './data';
import { TheMember } from './questions';
import { TryToSignIn, Visit } from './tasks';
import { InviteButton, MemberPanel, ProfileHeader, RowActions } from './ui';

test.describe('Colaboradores: acceso y sesiones', () => {
  test('a quien suspenden se le corta la sesión y no vuelve a entrar hasta que la reactivan', async ({ stage }) => {
    const { company, admin } = await aCompany(stage);
    const account = await stage.newMember(company, 'supervisor');
    const person = await stage.signedIn(account);
    const visitor = await stage.visitor();
    await person.attemptsTo(Visit.team(), Ensure.that(Row(account.email), isVisible()));

    await admin.attemptsTo(
      Visit.team(),
      Click.on(RowActions(account.name)),
      Click.on(MenuItem('Suspender acceso')),
      Ensure.that(Confirmation, containsText(`¿Suspender a ${account.name}?`)),
      Click.on(Button('Suspender').inside(Confirmation)),
      Ensure.that(Toast, containsText('Se suspendió el acceso')),
      Ensure.that(Row(account.email), containsText('Sin acceso')),
      Ensure.eventually(TheMember(company.id, account.email), (it) => it.toMatchObject({ status: 'suspended' })),
    );
    await person.attemptsTo(Reload.thePage(), Ensure.theUrl(/\/login/));
    await visitor.attemptsTo(
      TryToSignIn.as(account),
      Ensure.that(ErrorMessage, containsText(/acceso|desactivada|suspend/i)),
      Ensure.theUrl(/\/login/),
    );

    await admin.attemptsTo(
      Reload.thePage(),
      Click.on(RowActions(account.name)),
      Click.on(MenuItem('Reactivar acceso')),
      Ensure.that(Toast, containsText('vuelve a tener acceso')),
      Ensure.eventually(TheMember(company.id, account.email), (it) => it.toMatchObject({ status: 'active' })),
    );
    await visitor.attemptsTo(TryToSignIn.as(account), Ensure.theUrl(/\/inicio$/));
  });

  test('al cerrar sus sesiones la persona tiene que volver a entrar', async ({ stage }) => {
    const { company, admin, api } = await aCompany(stage);
    const account = await stage.newMember(company, 'supervisor');
    const person = await stage.signedIn(account);
    await person.attemptsTo(Visit.team(), Ensure.that(Row(account.email), isVisible()));
    const { id } = await memberByEmail(api, company.id, account.email);

    await admin.attemptsTo(
      Visit.member(id),
      Click.on(Button('Cerrar sesiones')),
      Click.on(Button('Cerrar sesiones').inside(Confirmation)),
      Ensure.that(Toast, containsText('Sesiones cerradas.')),
      Ensure.that(ProfileHeader, containsText('Con acceso')),
    );
    await person.attemptsTo(Reload.thePage(), Ensure.theUrl(/\/login/));
  });

  test('quien solo puede ver el equipo no invita, no suspende ni ve la ficha laboral', async ({ stage }) => {
    const { company, api } = await aCompany(stage);
    const account = await stage.newMember(company, 'supervisor');
    const cleaner = await stage.newMember(company, 'cleaner');
    const { id } = await memberByEmail(api, company.id, cleaner.email);
    const supervisor = await stage.signedIn(account);

    await supervisor.attemptsTo(
      Visit.team(),
      Ensure.that(Row(cleaner.email), isVisible()),
      Ensure.that(InviteButton, hasCount(0)),
      Ensure.that(RowActions(cleaner.name), hasCount(0)),
      Click.on(Row(cleaner.email)),
      Ensure.that(MemberPanel, containsText('Solo lectura')),
      Ensure.that(Button('Suspender').inside(MemberPanel), hasCount(0)),
      Visit.member(id, 'laboral'),
      Ensure.that(Tab('Perfil'), isVisible()),
      Ensure.that(Tab('Laboral'), isGone()),
      Ensure.that(Tab('Horario'), isGone()),
      Ensure.that(Button('Suspender'), hasCount(0)),
    );
  });

  test('quien no puede ver colaboradores no entra ni por la dirección', async ({ stage }) => {
    const { company } = await aCompany(stage);
    const cleaner = await stage.signedIn(await stage.newMember(company, 'cleaner'));

    await cleaner.attemptsTo(
      Open.url('/colaboradores'),
      Ensure.theUrl(/\/inicio$/),
      Ensure.that(Toast, containsText('No tienes acceso a esa sección.')),
    );
  });
});
