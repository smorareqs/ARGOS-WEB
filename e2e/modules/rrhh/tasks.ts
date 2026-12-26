import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import { BrowseTheWeb, Click, Interaction, Open, Target, Task } from '@screenplay';
import { Button, Confirmation } from '@support';

export const GoToHr = (tab: string, query = '') => Task.where(`entra a RRHH · ${tab}`, Open.url(`/rrhh?tab=${tab}${query}`));

/** Opciones con texto compuesto («nombre · puesto»): se eligen por su valor. */
export const ChooseValue = (value: string, target: Target) =>
  Interaction.where(`elige en ${target.description}`, async (actor) => {
    await target.resolveFor(actor).selectOption(value);
  });

export const PickReason = (reason: string, confirm: string) =>
  Task.where(
    `explica «${reason}»`,
    Click.on(Target.the(`motivo «${reason}»`).by((s) => s.getByText(reason, { exact: true })).inside(Confirmation)),
    Click.on(Button(confirm).inside(Confirmation)),
  );

/** Escribe en una celda de la planilla y sale de ella, como con Tab. */
export const CorrectCell = (value: number, target: Target) =>
  Interaction.where(`corrige ${target.description} a ${value}`, async (actor) => {
    const cell = target.resolveFor(actor);
    await cell.fill(String(value));
    await cell.press('Tab');
  });

/** Hace clic y comprueba que baja un archivo de verdad (por su firma). */
export const Download = (target: Target, kind: 'pdf' | 'xlsx') =>
  Interaction.where(`descarga ${kind} con ${target.description}`, async (actor) => {
    const page = BrowseTheWeb.as(actor).page;
    const [download] = await Promise.all([page.waitForEvent('download'), target.resolveFor(actor).click()]);
    expect(download.suggestedFilename()).toMatch(new RegExp(`\\.${kind}$`));
    const bytes = await readFile(await download.path());
    expect(bytes.subarray(0, kind === 'pdf' ? 4 : 2).toString()).toBe(kind === 'pdf' ? '%PDF' : 'PK');
    expect(bytes.length).toBeGreaterThan(500);
  });
