import { CallTheApi, Question } from '@screenplay';
import { dayFromToday } from '@support';
import { Assignment, Space } from './data';

export const Assignments = Question.about('las asignaciones según la API', (actor) =>
  CallTheApi.as(actor).get<Assignment[]>('/parking/assignments', { from: dayFromToday(-1), to: dayFromToday(8) }),
);

export const Spaces = Question.about('los espacios según la API', (actor) => CallTheApi.as(actor).get<Space[]>('/parking/spaces'));
