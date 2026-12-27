import { Locator, expect } from '@playwright/test';
import { BrowseTheWeb } from './abilities/browse-the-web';
import { Activity, Interaction, Question } from './actor';
import { Target } from './target';

export interface Expectation {
  readonly description: string;
  check(locator: Locator): Promise<void>;
}

const expectation = (description: string, check: (l: Locator) => Promise<void>): Expectation => ({ description, check });

export const isVisible = () => expectation('se ve', (l) => expect(l).toBeVisible());
export const isGone = () => expectation('no se ve', (l) => expect(l).toBeHidden());
export const isFocused = () => expectation('tiene el foco', (l) => expect(l).toBeFocused());
export const isEnabled = () => expectation('se puede usar', (l) => expect(l).toBeEnabled());
export const isDisabled = () => expectation('está deshabilitado', (l) => expect(l).toBeDisabled());
export const isChecked = () => expectation('está marcado', (l) => expect(l).toBeChecked());
export const hasText = (text: string | RegExp) => expectation(`dice «${text}»`, (l) => expect(l).toHaveText(text));
export const containsText = (text: string | RegExp) => expectation(`contiene «${text}»`, (l) => expect(l).toContainText(text));
export const hasValue = (value: string | RegExp) => expectation(`vale «${value}»`, (l) => expect(l).toHaveValue(value));
export const hasCount = (n: number) => expectation(`aparece ${n} veces`, (l) => expect(l).toHaveCount(n));
export const hasAttribute = (name: string, value: string | RegExp) =>
  expectation(`tiene ${name}=«${value}»`, (l) => expect(l).toHaveAttribute(name, value));

type Matcher<T> = (actual: ReturnType<typeof expect<Awaited<T>>>) => void | Promise<void>;

export const Ensure = {
  /** Comprueba algo de la pantalla; espera a que se cumpla. */
  that: (target: Target, expected: Expectation): Activity =>
    Interaction.where(`comprueba que ${target.description} ${expected.description}`, (actor) =>
      expected.check(target.resolveFor(actor)),
    ),

  /** Comprueba la dirección actual (ruta y parámetros). */
  theUrl: (pattern: RegExp): Activity =>
    Interaction.where(`comprueba que la dirección es ${pattern}`, (actor) =>
      expect(BrowseTheWeb.as(actor).page).toHaveURL(pattern),
    ),

  /**
   * Comprueba la respuesta de una pregunta; la repite hasta que se cumpla.
   *   Ensure.eventually(TheReservation.status(code), (it) => it.toBe('confirmed'))
   */
  eventually: <T>(question: Question<T>, matcher: Matcher<T>): Activity =>
    Interaction.where(`comprueba ${question.description}`, async (actor) => {
      await expect(async () => matcher(expect<Awaited<T>>(await question.answeredBy(actor)))).toPass({ timeout: 10_000 });
    }),
};
