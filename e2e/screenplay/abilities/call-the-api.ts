import { APIRequestContext } from '@playwright/test';
import { API_URL } from '../../support/env';
import { Ability, Actor } from '../actor';

export interface Credentials {
  readonly email: string;
  readonly password: string;
  /** Empresa a la que entra; hace falta si trabaja en varias. */
  readonly company?: string;
}

/** Respuesta de la API con error: conserva el estado para poder comprobarlo. */
export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly request: string,
    readonly body: string,
  ) {
    super(`${status} en ${request}: ${body.slice(0, 400)}`);
  }
}

interface SessionTokens {
  readonly status: 'authenticated' | 'select_tenant';
  readonly access_token: string;
  readonly refresh_token: string;
  readonly selection_token?: string;
  readonly platform_admin?: boolean;
  readonly memberships: readonly { readonly tenant_id: string; readonly tenant_name: string }[];
}

/**
 * Hablar con la API sin pasar por la pantalla. Sirve para preparar lo que una
 * prueba necesita y para comprobar que algo quedó guardado; nunca para saltarse
 * lo que la prueba dice probar.
 */
export class CallTheApi extends Ability {
  private token: string | null = null;

  constructor(
    private readonly http: APIRequestContext,
    private readonly credentials: Credentials | null = null,
  ) {
    super();
  }

  static as(actor: Actor): CallTheApi {
    return actor.abilityTo(CallTheApi);
  }

  get<T>(path: string, params?: Record<string, string | number | boolean>): Promise<T> {
    return this.send<T>('GET', path, undefined, params);
  }

  post<T>(path: string, body: unknown = {}): Promise<T> {
    return this.send<T>('POST', path, body);
  }

  put<T>(path: string, body: unknown): Promise<T> {
    return this.send<T>('PUT', path, body);
  }

  patch<T>(path: string, body: unknown): Promise<T> {
    return this.send<T>('PATCH', path, body);
  }

  delete<T>(path: string): Promise<T> {
    return this.send<T>('DELETE', path);
  }

  /** Abre una sesión nueva y devuelve sus credenciales (una por navegador). */
  async signIn(deviceId: string): Promise<{ readonly access: string; readonly refresh: string }> {
    if (!this.credentials) throw new Error('Esta persona no tiene cuenta.');
    const { email, password, company } = this.credentials;
    const device = { id: deviceId, name: 'Pruebas', platform: 'web' };
    let session = await this.raw<SessionTokens>('POST', '/auth/login', { email, password, device });
    if (session.status === 'select_tenant') {
      const chosen = session.memberships.find((m) => m.tenant_name === company);
      if (company && !chosen) throw new Error(`${email} no trabaja en ${company}.`);
      const target = chosen ? { tenant_id: chosen.tenant_id } : { platform: true };
      session = await this.raw<SessionTokens>('POST', '/auth/select-tenant', {
        ...target,
        selection_token: session.selection_token,
        device,
      });
    }
    return { access: session.access_token, refresh: session.refresh_token };
  }

  private async send<T>(method: string, path: string, body?: unknown, params?: Record<string, string | number | boolean>) {
    if (this.credentials && !this.token) this.token = (await this.signIn(crypto.randomUUID())).access;
    return this.raw<T>(method, path, body, params);
  }

  private async raw<T>(
    method: string,
    path: string,
    body?: unknown,
    params?: Record<string, string | number | boolean>,
  ): Promise<T> {
    const res = await this.http.fetch(`${API_URL}${path}`, {
      method,
      data: body,
      params,
      headers: { 'Accept-Language': 'es', ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}) },
    });
    const text = await res.text();
    if (!res.ok()) throw new ApiFailure(res.status(), `${method} ${path}`, text);
    return (text ? JSON.parse(text) : undefined) as T;
  }
}
