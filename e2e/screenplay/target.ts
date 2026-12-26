import { Locator, Page } from '@playwright/test';
import { BrowseTheWeb } from './abilities/browse-the-web';
import { Actor } from './actor';

type Find = (scope: Page | Locator) => Locator;

/**
 * Algo de la pantalla, con el nombre que le daría una persona. Se busca por lo
 * que se ve (rol, etiqueta, texto), no por clases de CSS.
 *
 *   const Save = Target.the('botón Guardar').by((s) => s.getByRole('button', { name: 'Guardar' }));
 *   Save.inside(Drawer)
 */
export class Target {
  private constructor(
    readonly description: string,
    private readonly find: Find,
    private readonly parent: Target | null = null,
  ) {}

  static the(description: string) {
    return { by: (find: Find) => new Target(description, find) };
  }

  inside(parent: Target): Target {
    return new Target(`${this.description} en ${parent.description}`, this.find, parent);
  }

  /** Solo los que contienen ese texto. */
  withText(text: string | RegExp): Target {
    return new Target(`${this.description} «${text}»`, (s) => this.find(s).filter({ hasText: text }), this.parent);
  }

  first(): Target {
    return new Target(`primer ${this.description}`, (s) => this.find(s).first(), this.parent);
  }

  resolveFor(actor: Actor): Locator {
    const scope = this.parent ? this.parent.resolveFor(actor) : BrowseTheWeb.as(actor).page;
    return this.find(scope);
  }
}
