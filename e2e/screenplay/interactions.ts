import { BrowseTheWeb } from './abilities/browse-the-web';
import { Activity, Interaction } from './actor';
import { Target } from './target';

export const Open = {
  url: (path: string): Activity =>
    Interaction.where(`abre ${path}`, async (actor) => {
      await BrowseTheWeb.as(actor).page.goto(path);
    }),
};

export const Reload = {
  thePage: (): Activity =>
    Interaction.where('recarga la página', async (actor) => {
      await BrowseTheWeb.as(actor).page.reload();
    }),
};

export const Click = {
  on: (target: Target): Activity =>
    Interaction.where(`hace clic en ${target.description}`, (actor) => target.resolveFor(actor).click()),
};

export const Hover = {
  over: (target: Target): Activity =>
    Interaction.where(`pasa el cursor sobre ${target.description}`, (actor) => target.resolveFor(actor).hover()),
};

export const Enter = {
  theValue: (value: string | number) => ({
    into: (target: Target): Activity =>
      Interaction.where(`escribe «${value}» en ${target.description}`, (actor) =>
        target.resolveFor(actor).fill(String(value)),
      ),
  }),
  thePassword: (value: string) => ({
    into: (target: Target): Activity =>
      Interaction.where(`escribe la contraseña en ${target.description}`, (actor) =>
        target.resolveFor(actor).fill(value),
      ),
  }),
};

export const Choose = {
  /** Opción de un <select> por su texto visible. */
  option: (label: string) => ({
    from: (target: Target): Activity =>
      Interaction.where(`elige «${label}» en ${target.description}`, async (actor) => {
        await target.resolveFor(actor).selectOption({ label });
      }),
  }),
};

export const Press = {
  key: (key: string): Activity =>
    Interaction.where(`presiona ${key}`, (actor) => BrowseTheWeb.as(actor).page.keyboard.press(key)),
};

export interface UploadedFile {
  readonly name: string;
  readonly mimeType: string;
  readonly buffer: Buffer;
}

export const Upload = {
  file: (file: UploadedFile) => ({
    to: (target: Target): Activity =>
      Interaction.where(`sube ${file.name} en ${target.description}`, (actor) =>
        target.resolveFor(actor).setInputFiles(file),
      ),
  }),
};
