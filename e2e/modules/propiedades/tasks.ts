import { BrowseTheWeb, Click, Interaction, Open, UploadedFile, Target } from '@screenplay';
import { Button } from '@support';

export const Visit = {
  properties: (query = '') => Open.url(`/propiedades${query}`),
  property: (code: string, section?: string) => Open.url(`/propiedades/${code}${section ? `?seccion=${section}` : ''}`),
};

/** Como una persona: toca el botón y elige el archivo en el diálogo del navegador. */
export const ChooseFile = {
  with: (file: UploadedFile) => ({
    from: (button: Target) =>
      Interaction.where(`elige ${file.name} desde ${button.description}`, async (actor) => {
        const chooser = BrowseTheWeb.as(actor).page.waitForEvent('filechooser');
        await button.resolveFor(actor).click();
        await (await chooser).setFiles(file);
      }),
  }),
};

export const UploadCover = (file: UploadedFile) => ChooseFile.with(file).from(Button('Subir foto'));
export const Confirm = (label: string) => Click.on(Button(label));
