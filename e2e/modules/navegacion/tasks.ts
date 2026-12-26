import { expect } from '@playwright/test';
import { Click, Ensure, Interaction, Task, hasCount, isVisible } from '@screenplay';
import { TheBrokenSections, TheOverflowingSections, ThePendingRequests, TheRejectedRequests } from './questions';
import { LoadError, MenuButton, NavLink, PageTitle } from './ui';

/** Abre una sección desde el menú y comprueba que cargó sin errores. */
export const VisitFromTheMenu = (section: string, route: string) =>
  Task.where(
    `abre ${section} desde el menú`,
    Click.on(MenuButton),
    Click.on(NavLink(section)),
    Ensure.theUrl(new RegExp(`${route}(\\?.*)?$`)),
    Ensure.that(PageTitle.first(), isVisible()),
    Ensure.eventually(ThePendingRequests(), (it) => it.toBe(0)),
    Ensure.that(LoadError, hasCount(0)),
    Ensure.eventually(TheRejectedRequests(), (it) => it.toEqual([])),
  );

/** Recorrer todo el menú tarda más que una comprobación: se pregunta una sola vez. */
export const EnsureEverySectionLoads = (sections: readonly (readonly [string, string])[]) =>
  Interaction.where('comprueba que cada sección del menú carga', async (actor) => {
    expect(await actor.asks(TheBrokenSections(sections))).toEqual([]);
  });

export const EnsureNothingOverflows = (routes: readonly string[]) =>
  Interaction.where('comprueba que ninguna sección se desborda', async (actor) => {
    expect(await actor.asks(TheOverflowingSections(routes))).toEqual([]);
  });
