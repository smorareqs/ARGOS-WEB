import { Click, Ensure, Enter, Open, ReadTheMail, Reload, containsText, hasAttribute, hasCount, isChecked, isGone, isVisible } from '@screenplay';
import { Button, Confirmation, ErrorMessage, Field, Heading, Option, Row, Toast, test } from '@support';
import { aCompany, anEmail, memberByEmail } from './data';
import { InvitationLinkStatus, LatestInvitationToken, MailsTo, PendingInvitationEmails, TheMember } from './questions';
import { Visit } from './tasks';
import {
  InvitationCard, InviteButton, InvitePanel, MemberPanel, PageBody, RoleOption, RoleTile, RowActions, SearchBox,
} from './ui';

test.describe('Colaboradores: lista e invitaciones', () => {
  test('la lista se filtra por rol, estado y búsqueda, y abre la ficha', async ({ stage }) => {
    const { company, admin, api } = await aCompany(stage);
    const cleaner = await stage.newMember(company, 'cleaner', 'Rosaura');
    const guard = await stage.newMember(company, 'security', 'Bartolo');
    const suspended = await memberByEmail(api, company.id, guard.email);
    await api.post(`/tenants/${company.id}/members/${suspended.id}/suspend`);

    await admin.attemptsTo(
      Visit.team(),
      Ensure.that(Row(cleaner.email), containsText('Con acceso')),
      Ensure.that(Row(guard.email), containsText('Sin acceso')),
      Click.on(RoleTile('Colaborador de limpieza')),
      Ensure.theUrl(/rol=cleaner/),
      Ensure.that(Row(cleaner.email), isVisible()),
      Ensure.that(Row(guard.email), hasCount(0)),
      Reload.thePage(),
      Ensure.that(RoleTile('Colaborador de limpieza'), hasAttribute('aria-pressed', 'true')),
      Ensure.that(Row(guard.email), hasCount(0)),
      Click.on(RoleTile('Colaborador de limpieza')),
      Click.on(Option('Sin acceso')),
      Ensure.theUrl(/estado=suspended/),
      Ensure.that(Row(guard.email), isVisible()),
      Ensure.that(Row(cleaner.email), hasCount(0)),
      Click.on(Option('Todos')),
      Enter.theValue('rosaur').into(SearchBox),
      Ensure.that(Row(cleaner.email), isVisible()),
      Ensure.that(Row(guard.email), hasCount(0)),
      Enter.theValue('nadie se llama asi').into(SearchBox),
      Ensure.that(PageBody, containsText('Nadie coincide')),
      Enter.theValue('').into(SearchBox),
      Click.on(Row(cleaner.email)),
      Ensure.theUrl(/ver=/),
      Ensure.that(Heading(cleaner.name).inside(MemberPanel), isVisible()),
      Click.on(Button('Abrir ficha').inside(MemberPanel)),
      Ensure.theUrl(/\/colaboradores\/[0-9a-f-]{36}$/),
      Ensure.that(Heading(cleaner.name), isVisible()),
    );
  });

  test('invitar valida el correo, envía el enlace y no deja invitar dos veces', async ({ stage }) => {
    const { company, admin } = await aCompany(stage);
    const email = anEmail();

    await admin.attemptsTo(
      Visit.team(),
      Click.on(InviteButton),
      Click.on(Button('Enviar invitación').inside(InvitePanel)),
      Ensure.that(InvitePanel, containsText('Escribe el correo de la persona.')),
      Enter.theValue('sin-arroba').into(Field('Correo electrónico').inside(InvitePanel)),
      Ensure.that(InvitePanel, containsText('Revisa el correo')),
      Enter.theValue(email).into(Field('Correo electrónico').inside(InvitePanel)),
      Click.on(RoleOption('Supervisor').inside(InvitePanel)),
      Click.on(Button('Enviar invitación').inside(InvitePanel)),
      Ensure.that(Toast, containsText(`Invitación enviada a ${email}.`)),
      Ensure.theUrl(/pestana=invitaciones/),
      Reload.thePage(),
      Ensure.that(InvitationCard(email), containsText('Supervisor')),
      Ensure.eventually(PendingInvitationEmails(company.id), (it) => it.toContain(email)),
      Ensure.eventually(MailsTo(email), (it) => it.toBe(1)),
      Click.on(InviteButton),
      Enter.theValue(email).into(Field('Correo electrónico').inside(InvitePanel)),
      Click.on(Button('Enviar invitación').inside(InvitePanel)),
      Ensure.that(ErrorMessage.inside(InvitePanel), containsText('Ya hay una invitación pendiente')),
      // Tampoco a quien ya está en la empresa.
      Enter.theValue(company.admin.email).into(Field('Correo electrónico').inside(InvitePanel)),
      Click.on(Button('Enviar invitación').inside(InvitePanel)),
      Ensure.that(ErrorMessage.inside(InvitePanel), containsText('ya es parte de la empresa')),
    );
  });

  test('una invitación se reenvía y se revoca, y el enlace deja de servir', async ({ stage }) => {
    const { company, admin, api } = await aCompany(stage);
    const email = anEmail();
    await api.post(`/tenants/${company.id}/invitations`, { email, role_key: 'cleaner' });
    const visitor = await stage.visitor();

    const linkNow = () => new ReadTheMail().linkTo('/invitacion', email);
    const firstLink = await linkNow();
    const tokenOf = (link: string) => new URL(link, 'http://localhost').searchParams.get('token')!;

    await admin.attemptsTo(
      Visit.team('?pestana=invitaciones'),
      Click.on(Button('Reenviar').inside(InvitationCard(email))),
      Ensure.that(Toast, containsText(`Reenviamos la invitación a ${email}.`)),
      // Llega un enlace nuevo y el anterior deja de servir.
      Ensure.eventually(LatestInvitationToken(email), (it) => it.not.toBe(tokenOf(firstLink))),
      Ensure.eventually(InvitationLinkStatus(tokenOf(firstLink)), (it) => it.toBe(404)),
    );
    const link = await linkNow();
    const code = tokenOf(link);
    await visitor.attemptsTo(Ensure.eventually(InvitationLinkStatus(code), (it) => it.toBe(200)));

    await admin.attemptsTo(
      Click.on(Button('Revocar').inside(InvitationCard(email))),
      Click.on(Button('Revocar').inside(Confirmation)),
      Ensure.that(Toast.withText('Invitación revocada.'), isVisible()),
      Ensure.that(InvitationCard(email), isGone()),
      Reload.thePage(),
      Ensure.that(PageBody, containsText('Sin invitaciones pendientes')),
    );
    await visitor.attemptsTo(
      Ensure.eventually(InvitationLinkStatus(code), (it) => it.toBe(404)),
      Open.url(link),
      Ensure.that(Heading(/invitación|enlace/i).first(), isVisible()),
      Ensure.that(Field('Contraseña'), isGone()),
    );
  });

  test('el rol se cambia desde la lista y «Deshacer» lo devuelve', async ({ stage }) => {
    const { company, admin } = await aCompany(stage);
    const person = await stage.newMember(company, 'cleaner');

    await admin.attemptsTo(
      Visit.team(),
      Click.on(Row(person.email)),
      Ensure.that(RoleOption('Colaborador de limpieza').inside(MemberPanel), isChecked()),
      Click.on(RoleOption('Seguridad').inside(MemberPanel)),
      Ensure.that(Toast, containsText('ahora es Seguridad')),
      Ensure.eventually(TheMember(company.id, person.email), (it) => it.toMatchObject({ role_key: 'security' })),
      Click.on(Button('Deshacer')),
      Ensure.eventually(TheMember(company.id, person.email), (it) => it.toMatchObject({ role_key: 'cleaner' })),
      Reload.thePage(),
      Ensure.that(RoleOption('Colaborador de limpieza').inside(MemberPanel), isChecked()),
    );
  });

  test('nadie puede suspenderse ni cambiarse el rol a sí mismo', async ({ stage }) => {
    const { company, admin } = await aCompany(stage);

    await admin.attemptsTo(
      Visit.team(),
      Ensure.that(Row(company.admin.email), isVisible()),
      Ensure.that(RowActions(company.admin.name), hasCount(0)),
      Click.on(Row(company.admin.email)),
      Ensure.that(MemberPanel, containsText('No puedes cambiar tu propio rol.')),
      Ensure.that(Button('Suspender').inside(MemberPanel), hasCount(0)),
    );
  });
});
