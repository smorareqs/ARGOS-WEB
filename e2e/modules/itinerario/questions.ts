import { CallTheApi, Question } from '@screenplay';
import { Task } from './data';

interface Detail extends Task {
  readonly timeline: readonly { readonly text: string }[];
}

const detail = (id: string) =>
  Question.about('la tarea guardada', (actor) => CallTheApi.as(actor).get<Detail>(`/tasks/${id}`));

/** Lo que quedó guardado, preguntado a la API con la cuenta de quien mira. */
export const TheTask = {
  status: (id: string) => Question.about('el estado de la tarea', async (actor) => (await detail(id).answeredBy(actor)).status),
  plan: (id: string) =>
    Question.about('a quién y para cuándo quedó la tarea', async (actor) => {
      const t = await detail(id).answeredBy(actor);
      return { assignee: t.assignee_id, date: t.date };
    }),
};

export const TheTasks = {
  ofProperty: (propertyId: string) =>
    Question.about('las tareas de la propiedad', async (actor) => {
      const page = await CallTheApi.as(actor).get<{ items: Task[] }>('/tasks', { property_id: propertyId, limit: 100 });
      return page.items.map((t) => ({ type: t.type, date: t.date, start: t.start, end: t.end, assignee: t.assignee_id, notes: t.notes, priority: t.priority }));
    }),
};
