import { BrowseTheWeb, Interaction, Question, Target } from '@screenplay';
import { readFile } from 'node:fs/promises';

/** Hace clic y guarda el contenido del archivo que se descarga. */
export const Download = (button: Target) =>
  Interaction.where(`descarga con ${button.description}`, async (actor) => {
    const waiting = BrowseTheWeb.as(actor).page.waitForEvent('download');
    await button.resolveFor(actor).click();
    const file = await waiting;
    actor.remembers('nombre del archivo', file.suggestedFilename());
    actor.remembers('archivo', await readFile(await file.path(), 'utf8'));
  });

export const TheDownloadedFile = () =>
  Question.about('lo que trae el archivo descargado', async (actor) => actor.recalls<string>('archivo'));
