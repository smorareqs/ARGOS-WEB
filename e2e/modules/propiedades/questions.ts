import { CallTheApi, Question } from '@screenplay';
import { properties } from './data';

export const TheProperty = (code: string) =>
  Question.about(`la propiedad ${code} en la API`, async (actor) =>
    (await properties(CallTheApi.as(actor))).find((p) => p.code === code),
  );
