import { ApiFailure, CallTheApi, Question, ReadTheMail } from '@screenplay';
import { Employee, members, pendingInvitations } from './data';

export const TheMember = (companyId: string, email: string) =>
  Question.about(`la membresía de ${email}`, async (actor) =>
    (await members(CallTheApi.as(actor), companyId)).find((m) => m.email === email),
  );

export const PendingInvitationEmails = (companyId: string) =>
  Question.about('los correos con invitación pendiente', async (actor) =>
    (await pendingInvitations(CallTheApi.as(actor), companyId)).map((i) => i.email),
  );

export const MailsTo = (email: string) =>
  Question.about(`cuántos correos recibió ${email}`, async (actor) => ReadTheMail.as(actor).sentTo(email).length);

/** El código del enlace del último correo de invitación. */
export const LatestInvitationToken = (email: string) =>
  Question.about(`el enlace vigente de ${email}`, async (actor) => {
    const link = await ReadTheMail.as(actor).linkTo('/invitacion', email);
    return new URL(link, 'http://localhost').searchParams.get('token');
  });

/** Si el enlace de la invitación todavía sirve (estado de la vista previa). */
export const InvitationLinkStatus = (token: string) =>
  Question.about('el estado del enlace de invitación', (actor) =>
    CallTheApi.as(actor)
      .get(`/auth/invitations/${token}`)
      .then(() => 200, (e: unknown) => (e as ApiFailure).status),
  );

export const TheEmployee = (userId: string) =>
  Question.about('la ficha laboral guardada', async (actor) =>
    (await CallTheApi.as(actor).get<{ items: Employee[] }>('/employees', { user_id: userId })).items[0],
  );
