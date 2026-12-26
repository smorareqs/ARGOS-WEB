import { BrowserContext, Page } from '@playwright/test';
import { Ability, Actor } from '../actor';

/**
 * Usar ARGOS en un navegador propio. Anota lo que la persona no ve pero está
 * roto: excepciones de JavaScript, errores de Angular y respuestas 5xx de la
 * API. Al terminar, la prueba falla si hubo alguno (support/fixtures.ts).
 */
export class BrowseTheWeb extends Ability {
  readonly problems: string[] = [];

  constructor(
    private readonly context: BrowserContext,
    private current: Page,
  ) {
    super();
  }

  static async using(context: BrowserContext): Promise<BrowseTheWeb> {
    const ability = new BrowseTheWeb(context, await context.newPage());
    ability.watch(ability.current);
    context.on('page', (page) => ability.watch(page));
    return ability;
  }

  static as(actor: Actor): BrowseTheWeb {
    return actor.abilityTo(BrowseTheWeb);
  }

  get page(): Page {
    return this.current;
  }

  /** Pasa a otra pestaña que se abrió. */
  switchTo(page: Page): void {
    this.current = page;
  }

  override async dispose(): Promise<void> {
    await this.context.close();
  }

  private watch(page: Page): void {
    page.on('pageerror', (err) => this.problems.push(`Excepción: ${err.message}`));
    page.on('console', (msg) => {
      // Angular informa sus errores con console.error('ERROR', …).
      if (msg.type() === 'error' && msg.text().startsWith('ERROR')) this.problems.push(msg.text());
    });
    page.on('response', (res) => {
      if (res.status() >= 500) {
        this.problems.push(`${res.status()} en ${res.request().method()} ${new URL(res.url()).pathname}`);
      }
    });
  }
}
