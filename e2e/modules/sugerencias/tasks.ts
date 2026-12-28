import { Click, Enter, Open, Question, Task } from '@screenplay';
import { Button, Cast, Field, NewCompany, Stage } from '@support';
import { ReceivedShot, Sheet, SuggestionsButton } from './ui';

export const OpenTheSheet = () => Task.where('toca el botón de sugerencias', Click.on(SuggestionsButton));

export const Write = (title: string, description: string) =>
  Task.where(
    `escribe «${title}»`,
    Enter.theValue(title).into(Field('Título').inside(Sheet)),
    Enter.theValue(description).into(Field('Descripción').inside(Sheet)),
  );

export const SendIt = () => Task.where('la manda', Click.on(Button('Enviar').inside(Sheet)));

export const OpenInbox = (query = '') => Task.where('abre las sugerencias en la consola', Open.url(`/plataforma/sugerencias${query}`));

/** El botón nace apagado: lo prende la plataforma en cada empresa. */
export async function giveTheButton(stage: Stage, company: NewCompany): Promise<void> {
  await stage.apiOf(Cast.paula).patch(`/platform/tenants/${company.id}`, { feedback_enabled: true });
}

interface Received {
  readonly title: string;
  readonly status: string;
  readonly screen: string;
  readonly route: string;
}

/** Lo que guardó la API de esa empresa, de la más nueva a la más vieja. */
export const ReceivedFrom = (stage: Stage, company: NewCompany) =>
  Question.about('lo que llegó a ARGOS', async () => (await stage.apiOf(Cast.paula).get<{ items: Received[] }>('/platform/feedback', { tenant_id: company.id })).items);

export const ShotWidth = Question.about('el ancho real de la captura', (actor) =>
  ReceivedShot.resolveFor(actor).evaluate((img: HTMLImageElement) => img.naturalWidth),
);
