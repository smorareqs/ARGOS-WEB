import { ApiFailure, BrowseTheWeb, CallTheApi, Question } from '@screenplay';

export interface Settings {
  readonly name: string;
  readonly legal_name: string;
  readonly nit: string;
  readonly timezone: string;
  readonly currency: string;
  readonly checkin_time: string;
  readonly checkout_time: string;
  readonly checkout_alarm_minutes: number;
  readonly guest_instructions: string;
  readonly logo_url: string | null;
  readonly wordmark_url: string | null;
  readonly brand: { readonly primary: string } | null;
}

export interface Role {
  readonly id: string;
  readonly key: string;
  readonly name: string;
  readonly scoped: boolean;
  readonly customized: boolean;
  readonly permissions: readonly string[];
}

export const TheSettings = (companyId: string) =>
  Question.about('la configuración guardada', (actor) => CallTheApi.as(actor).get<Settings>(`/tenants/${companyId}/settings`));

export const TheRole = (companyId: string, name: string) =>
  Question.about(`el rol «${name}»`, async (actor) =>
    (await CallTheApi.as(actor).get<{ items: Role[] }>(`/tenants/${companyId}/roles`)).items.find((r) => r.name === name),
  );

export const TheRoleOf = (companyId: string, email: string) =>
  Question.about(`el rol de ${email}`, async (actor) =>
    (await CallTheApi.as(actor).get<{ items: { email: string; role_key: string }[] }>(`/tenants/${companyId}/members`)).items.find((m) => m.email === email)?.role_key,
  );

/** El color principal con el que está pintado el panel (lo pone la marca). */
export const ThePanelColor = Question.about('el color principal del panel', (actor) =>
  BrowseTheWeb.as(actor).page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim().toLowerCase(),
  ),
);

/** Estado HTTP al intentar cambiar la configuración por la API. */
export const SavingSettingsAnswers = (companyId: string) =>
  Question.about('la respuesta del servidor al guardar', (actor) =>
    CallTheApi.as(actor)
      .patch(`/tenants/${companyId}/settings`, { name: 'No debería' })
      .then(() => 200, (e: unknown) => (e as ApiFailure).status),
  );
