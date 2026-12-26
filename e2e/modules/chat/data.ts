import { expect, request } from '@playwright/test';
import { API_URL, Account, NewCompany, Stage, dayFromToday, token } from '@support';
import { ReadTheMail } from '@screenplay';
import { giveStaffRecord } from './members';

export interface Team {
  readonly company: NewCompany;
  readonly boss: Account;
  readonly cleaner: Account;
}

/** Una empresa propia con su administradora y una persona de limpieza. */
export async function aTeam(stage: Stage): Promise<Team> {
  const company = await stage.newCompany();
  const cleaner = await stage.newMember(company, 'cleaner', 'Limpieza');
  await giveStaffRecord(stage, company, company.admin.email);
  await giveStaffRecord(stage, company, cleaner.email);
  return { company, boss: company.admin, cleaner };
}

export interface GuestStay {
  readonly guestName: string;
  readonly reservationCode: string;
  readonly propertyName: string;
  readonly propertyCode: string;
  writes(body: string): Promise<void>;
  reads(): Promise<string[]>;
  close(): Promise<void>;
}

/** Una reserva en curso cuyo huésped ya entró a su app (con el código que le llegó por correo). */
export async function aGuestStay(stage: Stage, company: NewCompany): Promise<GuestStay> {
  const id = token();
  const api = stage.apiOf(company.admin);
  const propertyCode = `H${id}`.toUpperCase().slice(0, 12);
  const propertyName = `Casa ${id}`;
  const property = await api.post<{ id: string }>('/properties', { code: propertyCode, name: propertyName, type: 'house' });
  const channels = await api.get<{ items: { id: string; kind: string }[] }>('/channels');
  const email = `huesped.${id}@pruebas.gt`;
  const guestName = `Huésped ${id}`;
  const reservation = await api.post<{ code: string }>('/reservations', {
    property_id: property.id,
    channel_id: channels.items.find((c) => c.kind === 'direct')!.id,
    check_in_date: dayFromToday(0),
    check_out_date: dayFromToday(3),
    guest: { full_name: guestName, email },
  });

  const mail = new ReadTheMail();
  const codeInMail = () =>
    mail
      .sentTo(email)
      .map((m) => /código ([A-Z0-9]{4}-[A-Z0-9]{4})/.exec(m.html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '))?.[1])
      .find((c) => !!c) ?? '';
  await expect.poll(codeInMail, { message: `código de acceso para ${email}`, timeout: 20_000 }).not.toBe('');
  const code = codeInMail();

  const http = await request.newContext({ extraHTTPHeaders: { 'Accept-Language': 'es' } });
  const session = await http.post(`${API_URL}/guest/auth`, { data: { email, code } });
  if (!session.ok()) throw new Error(`El huésped no pudo entrar: ${await session.text()}`);
  const headers = { Authorization: `Bearer ${(await session.json()).access_token}` };
  return {
    guestName,
    reservationCode: reservation.code,
    propertyName,
    propertyCode,
    async writes(body) {
      const res = await http.post(`${API_URL}/guest/chat/messages`, { headers, data: { body } });
      if (!res.ok()) throw new Error(`El huésped no pudo escribir: ${await res.text()}`);
    },
    async reads() {
      const res = await (await http.get(`${API_URL}/guest/chat`, { headers })).json();
      return (res.messages?.items ?? res.messages ?? []).map((m: { body: string | null }) => m.body ?? '');
    },
    close: () => http.dispose(),
  };
}
