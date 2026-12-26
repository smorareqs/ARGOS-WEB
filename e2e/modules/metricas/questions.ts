import { CallTheApi, Question } from '@screenplay';

/** Las metas guardadas, con las desactivadas. */
export const TheSavedGoals = () =>
  Question.about('las metas guardadas', (actor) => CallTheApi.as(actor).get<Record<string, unknown>[]>('/metrics/goals', { all: true }));

/** Las limpiezas del equipo en ese período, según la API. */
export const TheCleanings = (range: '7d' | '30d') =>
  Question.about(`cuántas limpiezas hay en ${range}`, async (actor) => {
    const board = await CallTheApi.as(actor).get<{ people: { cleanings: number }[] }>('/metrics/board', { range });
    return board.people.reduce((n, p) => n + p.cleanings, 0);
  });
