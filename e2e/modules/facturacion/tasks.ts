import { BrowseTheWeb, Click, Enter, Interaction, Open, Task } from '@screenplay';
import { Button, Confirmation, Field } from '@support';
import { expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { NewKeyValue, PdfButton, PlanCard, PlanPicker } from './ui';

export const GoTo = {
  billing: () => Task.where('abre la facturación', Open.url('/configuracion?tab=facturacion')),
  integrations: () => Task.where('abre las integraciones', Open.url('/configuracion?tab=integraciones')),
};

export const ChoosePlan = (name: string, confirmLabel: string) =>
  Task.where(
    `cambia al plan ${name}`,
    Click.on(Button(/^(Cambiar plan|Elegir plan)$/)),
    Click.on(PlanCard(name)),
    Click.on(Button(/^(Cambiar a|Cambiar y pagar)/).inside(PlanPicker)),
    Click.on(Button(confirmLabel).inside(Confirmation)),
  );

export const Pay = () => Task.where('paga la factura pendiente', Click.on(Button(/^Pagar Q/)));

export const DownloadTheInvoice = (number: string) =>
  Interaction.where(`descarga el PDF de ${number}`, async (actor) => {
    const page = BrowseTheWeb.as(actor).page;
    const [download] = await Promise.all([page.waitForEvent('download'), PdfButton.first().resolveFor(actor).click()]);
    expect(download.suggestedFilename()).toBe(`factura-${number.toLowerCase()}.pdf`);
    const content = readFileSync(await download.path());
    expect(content.subarray(0, 5).toString()).toBe('%PDF-');
    expect(content.length).toBeGreaterThan(500);
  });

export const CreateKey = (name: string) =>
  Task.where(
    `crea la clave «${name}»`,
    Click.on(Button(/^(Crear clave|Conectar otro sitio)$/)),
    Enter.theValue(name).into(Field('Dónde se usa')),
    Click.on(Button('Crear clave')),
  );

export const CopyTheKey = () =>
  Interaction.where('anota la clave que se muestra', async (actor) => {
    const code = NewKeyValue.resolveFor(actor);
    await expect(code).toHaveText(/^argos_\S{20,}$/);
    actor.remembers('clave', (await code.innerText()).trim());
  });
