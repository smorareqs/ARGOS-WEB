import { ApiFailure, CallTheApi, Question, ReadTheMail } from '@screenplay';
import { Booking, GuestRow } from './data';

/** Reservas de una propiedad, ordenadas por entrada. */
export const BookingsOf = (propertyId: string) =>
  Question.about('las reservas de la propiedad según la API', async (actor) => {
    const { items } = await CallTheApi.as(actor).get<{ items: Booking[] }>('/reservations', { limit: 500 });
    return items.filter((r) => r.property_id === propertyId).sort((a, b) => a.check_in_date.localeCompare(b.check_in_date));
  });

export const TheBooking = (id: string) =>
  Question.about('la reserva según la API', (actor) =>
    CallTheApi.as(actor).get<Booking & { events: unknown[] }>(`/reservations/${id}`),
  );

export const GuestsMatching = (q: string) =>
  Question.about(`los huéspedes que coinciden con «${q}»`, async (actor) =>
    (await CallTheApi.as(actor).get<{ items: GuestRow[] }>('/guests', { q, limit: 100 })).items,
  );

export const MailTo = (address: string) =>
  Question.about(`los correos a ${address}`, async () => new ReadTheMail().sentTo(address).length);

/** El código con que la API rechaza ese pedido (o 0 si lo acepta). */
export const Rejection = (path: string, body: unknown) =>
  Question.about(`el rechazo de POST ${path}`, async (actor) => {
    try {
      await CallTheApi.as(actor).post(path, body);
      return 0;
    } catch (e) {
      if (e instanceof ApiFailure) return e.status;
      throw e;
    }
  });
