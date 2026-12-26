import { CallTheApi, Question } from '@screenplay';

/** El estado que la API guarda de la alerta con ese mensaje. */
export const TheAlertStatus = (message: string) =>
  Question.about(`cómo quedó la alerta «${message}»`, async (actor) => {
    const { items } = await CallTheApi.as(actor).get<{ items: { message: string; status: string }[] }>('/alerts', { status: 'open' });
    const resolved = await CallTheApi.as(actor).get<{ items: { message: string; status: string }[] }>('/alerts', { status: 'resolved' });
    return [...items, ...resolved.items].find((a) => a.message.startsWith(message))?.status;
  });
