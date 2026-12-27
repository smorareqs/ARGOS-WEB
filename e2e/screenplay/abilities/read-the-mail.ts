import { expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Ability, Actor } from '../actor';

const FOLDER = join(__dirname, '..', '..', '.artifacts', 'mail');

export interface Mail {
  readonly file: string;
  readonly subject: string;
  readonly html: string;
}

/** Leer los correos que ARGOS habría enviado (el worker los deja como HTML). */
export class ReadTheMail extends Ability {
  static as(actor: Actor): ReadTheMail {
    return actor.abilityTo(ReadTheMail);
  }

  /** Correos de una dirección, del más viejo al más nuevo. */
  sentTo(email: string): readonly Mail[] {
    const suffix = `-${email.replace(/[^a-zA-Z0-9._-]+/g, '_')}.html`;
    return readdirSync(FOLDER)
      .filter((f) => f.endsWith(suffix))
      .sort()
      .map((file) => {
        const html = readFileSync(join(FOLDER, file), 'utf8');
        return { file, html, subject: /\| Asunto: (.*?) -->/.exec(html)?.[1] ?? '' };
      });
  }

  /** Espera un correo cuyo contenido tenga un enlace a `path` y lo devuelve (relativo). */
  async linkTo(path: string, email: string): Promise<string> {
    const find = () => {
      const pattern = new RegExp(`href="[^"]*?(${path}[^"]*)"`);
      const links = this.sentTo(email).map((m) => pattern.exec(m.html)?.[1]).filter((l) => !!l);
      return links.at(-1)?.replaceAll('&amp;', '&') ?? null;
    };
    await expect.poll(find, { message: `correo para ${email} con enlace a ${path}`, timeout: 20_000 }).not.toBeNull();
    return find()!;
  }

  /** Espera el código de 6 dígitos del último correo de registro. */
  async codeFor(email: string): Promise<string> {
    const find = () => this.sentTo(email).map((m) => />(\d{6})</.exec(m.html)?.[1]).filter((c) => !!c).at(-1) ?? null;
    await expect.poll(find, { message: `código para ${email}`, timeout: 20_000 }).not.toBeNull();
    return find()!;
  }
}
