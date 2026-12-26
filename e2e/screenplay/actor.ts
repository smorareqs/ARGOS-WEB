import { test } from '@playwright/test';

/** Lo que una persona puede usar: el navegador, la API, el correo. */
export abstract class Ability {
  /** Libera lo que haya abierto, al terminar la prueba. */
  async dispose(): Promise<void> {}
}

export type AbilityType<T extends Ability> = abstract new (...args: never[]) => T;

/** Algo que la persona hace: una tarea del negocio o una acción en pantalla. */
export interface Activity {
  readonly description: string;
  performAs(actor: Actor): Promise<void>;
}

/** Quien usa ARGOS en una prueba. Hace cosas (`attemptsTo`) y mira (`asks`). */
export class Actor {
  private readonly abilities = new Map<unknown, Ability>();
  private readonly notes = new Map<string, unknown>();

  constructor(readonly name: string) {}

  whoCan(...abilities: Ability[]): this {
    for (const a of abilities) this.abilities.set(a.constructor, a);
    return this;
  }

  abilityTo<T extends Ability>(type: AbilityType<T>): T {
    const found = this.abilities.get(type);
    if (!found) throw new Error(`${this.name} no tiene la habilidad ${type.name}.`);
    return found as T;
  }

  /** Cada paso sale en el reporte con el nombre de la persona. */
  async attemptsTo(...activities: readonly Activity[]): Promise<void> {
    for (const activity of activities) {
      await test.step(`${this.name} ${activity.description}`, () => activity.performAs(this));
    }
  }

  asks<T>(question: Question<T>): Promise<T> {
    return test.step(`${this.name} mira ${question.description}`, () => question.answeredBy(this));
  }

  /** Guarda un dato para un paso posterior (un código, un enlace del correo). */
  remembers<T>(key: string, value: T): void {
    this.notes.set(key, value);
  }

  recalls<T>(key: string): T {
    if (!this.notes.has(key)) throw new Error(`${this.name} no anotó «${key}».`);
    return this.notes.get(key) as T;
  }

  async leaves(): Promise<void> {
    for (const a of this.abilities.values()) await a.dispose();
  }
}

/** Algo que la persona puede averiguar: el estado de la pantalla o de los datos. */
export interface Question<T> {
  readonly description: string;
  answeredBy(actor: Actor): Promise<T>;
}

export const Question = {
  about<T>(description: string, answer: (actor: Actor) => Promise<T>): Question<T> {
    return { description, answeredBy: answer };
  },
};

/** Tarea del negocio: se compone de otras tareas y acciones. */
export const Task = {
  where(description: string, ...activities: readonly Activity[]): Activity {
    return { description, performAs: (actor) => actor.attemptsTo(...activities) };
  },
};

/** Acción que usa una habilidad directamente. */
export const Interaction = {
  where(description: string, perform: (actor: Actor) => Promise<void>): Activity {
    return { description, performAs: perform };
  },
};
