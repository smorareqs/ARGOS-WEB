import { BrowseTheWeb, Ensure, Interaction, Question } from '@screenplay';
import { Button, test, unique } from '@support';
import { expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { aStockroom, anItem } from './data';
import { GoToInventory } from './tasks';

const ExportTheMovements = Interaction.where('exporta los movimientos a CSV', async (actor) => {
  const page = BrowseTheWeb.as(actor).page;
  const [download] = await Promise.all([page.waitForEvent('download'), Button('Exportar CSV').resolveFor(actor).click()]);
  actor.remembers('csv', { name: download.suggestedFilename(), body: await readFile(await download.path(), 'utf8') });
});
const TheFile = Question.about('el archivo descargado', async (actor) => actor.recalls<{ name: string; body: string }>('csv'));

test.describe('Inventario · movimientos', () => {
  test('exporta los movimientos en un CSV con sus datos', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Detergente'), category: 'cleaning', stock: 7 });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory('movimientos'),
      Ensure.eventually(
        Question.about('que la fila cargó', async (actor) => BrowseTheWeb.as(actor).page.getByRole('row').filter({ hasText: item.name }).count()),
        (it) => it.toBe(1),
      ),
      ExportTheMovements,
      Ensure.eventually(TheFile, (it) => it.toMatchObject({ name: 'movimientos-inventario.csv', body: expect.stringContaining(item.name) })),
    );
  });
});
