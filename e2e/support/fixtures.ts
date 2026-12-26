import { APIRequestContext, Browser, BrowserContextOptions, expect, request as requests, test as base } from '@playwright/test';
import { Actor } from '../screenplay/actor';
import { BrowseTheWeb } from '../screenplay/abilities/browse-the-web';
import { CallTheApi } from '../screenplay/abilities/call-the-api';
import { ReadTheMail } from '../screenplay/abilities/read-the-mail';
import { Account, Cast, PASSWORD } from './cast';
import { token } from './unique';

export type Feature = 'reservations' | 'parking' | 'shared_areas' | 'guest_chat' | 'payroll' | 'smart_locks';

const ALL_FEATURES: Record<Feature, boolean> = {
  reservations: true, parking: true, shared_areas: true, guest_chat: true, payroll: true, smart_locks: true,
};

export interface NewCompany {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly admin: Account;
}

/** Reparte los papeles: cada persona llega con su propio navegador. */
export class Stage {
  private readonly actors: Actor[] = [];
  private readonly expected: RegExp[] = [];

  constructor(
    private readonly browser: Browser,
    private readonly http: APIRequestContext,
  ) {}

  /** Persona sin sesión: ve el sitio público y el acceso. */
  async visitor(name = 'Visitante', options: BrowserContextOptions = {}): Promise<Actor> {
    const context = await this.browser.newContext(options);
    const actor = new Actor(name).whoCan(await BrowseTheWeb.using(context), new CallTheApi(this.http), new ReadTheMail());
    this.actors.push(actor);
    return actor;
  }

  /**
   * Persona con la sesión ya abierta, sin pasar por la pantalla de acceso (esa
   * la prueba el módulo «acceso»).
   */
  async signedIn(account: Account, options: BrowserContextOptions = {}): Promise<Actor> {
    const api = new CallTheApi(this.http, account);
    const device = crypto.randomUUID();
    const { refresh } = await api.signIn(device);
    const context = await this.browser.newContext(options);
    await context.addInitScript(
      ([deviceId, refreshToken]) => {
        // Una sola vez: ARGOS cambia el refresh token en cada uso, y al cerrar
        // sesión no debe volver. localStorage falla en páginas sin origen.
        if (location.origin === 'null' || localStorage.getItem('e2e.sesion')) return;
        localStorage.setItem('e2e.sesion', '1');
        localStorage.setItem('argos.device_id', deviceId);
        localStorage.setItem('argos.refresh_token', refreshToken);
      },
      [device, refresh] as const,
    );
    const actor = new Actor(account.name).whoCan(await BrowseTheWeb.using(context), api, new ReadTheMail());
    this.actors.push(actor);
    return actor;
  }

  /** Solo la API, sin navegador: para preparar datos como esa persona. */
  apiOf(account: Account): CallTheApi {
    return new CallTheApi(this.http, account);
  }

  /**
   * Empresa nueva y vacía con su administradora. Para lo que afecta a toda la
   * empresa (marca, módulos, roles, suscripción) o necesita empezar de cero.
   */
  async newCompany(features: Partial<Record<Feature, boolean>> = {}, options: { trialDays?: number; planKey?: string } = {}): Promise<NewCompany> {
    const id = token();
    const name = `Empresa ${id}`;
    const email = `admin.${id}@pruebas.gt`;
    const tenant = await this.apiOf(Cast.paula).post<{ id: string; slug: string }>('/platform/tenants', {
      name, slug: `e2e_${id}`, admin_email: email, features: { ...ALL_FEATURES, ...features },
      trial_days: options.trialDays, plan_key: options.planKey,
    });
    const admin = await this.accept(email, `Admin ${id}`, name);
    return { id: tenant.id, name, slug: tenant.slug, admin };
  }

  /** Suma a una empresa una persona nueva con ese rol (invitación aceptada). */
  async newMember(company: { readonly admin: Account; readonly name: string }, roleKey: string, name = 'Persona'): Promise<Account> {
    const id = token();
    const email = `${roleKey.replaceAll('_', '.')}.${id}@pruebas.gt`;
    const api = this.apiOf(company.admin);
    const { tenant } = await api.get<{ tenant: { id: string } }>('/auth/me');
    await api.post(`/tenants/${tenant.id}/invitations`, { email, role_key: roleKey });
    return this.accept(email, `${name} ${id}`, company.name);
  }

  /** Declara un error de servidor o de JavaScript que esta prueba provoca a propósito. */
  expectsProblem(pattern: RegExp): void {
    this.expected.push(pattern);
  }

  async close(): Promise<void> {
    const problems = this.actors.flatMap((a) =>
      a.abilityTo(BrowseTheWeb).problems.filter((p) => !this.expected.some((e) => e.test(p))).map((p) => `${a.name}: ${p}`),
    );
    for (const a of this.actors) await a.leaves();
    expect(problems, 'Errores que la persona no vio en pantalla').toEqual([]);
  }

  private async accept(email: string, fullName: string, company: string): Promise<Account> {
    const link = await new ReadTheMail().linkTo('/invitacion', email);
    await new CallTheApi(this.http).post('/auth/invitations/accept', {
      token: new URL(link, 'http://localhost').searchParams.get('token'), password: PASSWORD, full_name: fullName,
      device: { id: crypto.randomUUID(), name: 'Pruebas', platform: 'web' },
    });
    return { name: fullName, email, password: PASSWORD, company };
  }
}

/** `test` de todas las pruebas: agrega el escenario (`stage`). */
export const test = base.extend<{ stage: Stage }>({
  stage: async ({ browser }, use) => {
    const http = await requests.newContext();
    const stage = new Stage(browser, http);
    await use(stage);
    await stage.close();
    await http.dispose();
  },
});
