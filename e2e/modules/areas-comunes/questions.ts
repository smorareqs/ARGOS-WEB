import { CallTheApi, Question } from '@screenplay';
import { dayFromToday } from '@support';
import { Area, AreaBooking } from './data';

export const Bookings = Question.about('las reservas de áreas según la API', (actor) =>
  CallTheApi.as(actor).get<AreaBooking[]>('/shared-areas/bookings', { from: dayFromToday(0), to: dayFromToday(8) }),
);

export const TheArea = (id: string) =>
  Question.about('el área según la API', async (actor) =>
    (await CallTheApi.as(actor).get<Area[]>('/shared-areas', { all: true })).find((a) => a.id === id) ?? null,
  );
