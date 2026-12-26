import { expect } from '@playwright/test';
import { BrowseTheWeb, Interaction, Question } from '@screenplay';
import { LoadError, MenuButton, NavLink, PageTitle } from './ui';

interface Traffic {
  pending: Set<unknown>;
  rejected: string[];
}

/** Empieza a anotar lo que la pantalla le pide a la API: lo pendiente y lo que rechaza. */
export const WatchTheApi = () =>
  Interaction.where('observa lo que la pantalla le pide a la API', async (actor) => {
    const traffic: Traffic = { pending: new Set(), rejected: [] };
    const page = BrowseTheWeb.as(actor).page;
    const isApi = (url: string) => url.includes('/api/v1/');
    page.on('request', (r) => isApi(r.url()) && traffic.pending.add(r));
    page.on('requestfinished', (r) => traffic.pending.delete(r));
    page.on('requestfailed', (r) => traffic.pending.delete(r));
    page.on('response', (r) => {
      if (isApi(r.url()) && r.status() >= 400) {
        traffic.rejected.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`);
      }
    });
    actor.remembers('api', traffic);
  });

export const ThePendingRequests = () =>
  Question.about('cuántas peticiones faltan por responder', async (actor) => actor.recalls<Traffic>('api').pending.size);

export const TheRejectedRequests = () =>
  Question.about('las peticiones que la API rechazó', async (actor) => [...actor.recalls<Traffic>('api').rejected]);

/**
 * Abre cada sección desde el menú y devuelve las que no cargaron bien: aviso de error en pantalla
 * o peticiones que la API rechazó. Recorre todas para que un fallo no esconda los siguientes.
 */
export const TheBrokenSections = (sections: readonly (readonly [string, string])[]) =>
  Question.about(`qué secciones no cargan bien de ${sections.length}`, async (actor) => {
    const page = BrowseTheWeb.as(actor).page;
    const traffic = actor.recalls<Traffic>('api');
    const broken: string[] = [];
    for (const [section, route] of sections) {
      const before = traffic.rejected.length;
      await MenuButton.resolveFor(actor).click();
      await NavLink(section).resolveFor(actor).click();
      await expect(page).toHaveURL(new RegExp(`${route}(\\?.*)?$`));
      await expect(PageTitle.first().resolveFor(actor)).toBeVisible();
      await expect.poll(() => traffic.pending.size).toBe(0);
      await page.waitForLoadState('networkidle');
      const errors = await LoadError.resolveFor(actor).allInnerTexts();
      const rejected = traffic.rejected.slice(before);
      if (errors.length || rejected.length) broken.push(`${section}: ${[...errors, ...rejected].join(' · ')}`);
    }
    return broken;
  });

/** Recorre las rutas y devuelve las que se desbordan hacia los lados, con los píxeles de más. */
export const TheOverflowingSections = (routes: readonly string[]) =>
  Question.about(`qué secciones se desbordan de ${routes.length}`, async (actor) => {
    const page = BrowseTheWeb.as(actor).page;
    const out: string[] = [];
    for (const route of routes) {
      await page.goto(route);
      await page.getByRole('heading', { level: 1 }).waitFor();
      await page.waitForLoadState('networkidle');
      const px = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (px > 0) out.push(`${route}: ${px}px de más`);
    }
    return out;
  });
