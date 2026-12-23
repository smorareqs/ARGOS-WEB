import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BillingApi } from '../../services/billing-api.service';
import { ApiKey } from '../../models/billing.model';
import { toApiError } from '../../../../core/http/api-error';
import { ToastService } from '../../../../core/services/toast.service';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { API_BASE_URL } from '../../../../core/tokens/api.tokens';
import { SessionStore } from '../../../../core/store/session.store';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InkIconComponent } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { SettingSectionComponent } from '../../../../shared/molecules/setting-section/setting-section.component';
import { addDays, toDayKey } from '../../../../shared/utils/time';

/**
 * Integraciones: por dónde entran reservas a ARGOS. El sitio web de la empresa
 * usa una clave API (fase06.md §4.1), que se muestra completa una sola vez;
 * Airbnb y Booking se conectan por iCal desde Reservas.
 */
@Component({
  selector: 'app-api-keys-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, ButtonComponent, IconComponent, InkIconComponent, InputComponent, FormFieldComponent, EmptyStateComponent, SettingSectionComponent],
  template: `
    <app-setting-section title="Tu sitio web" hint="Las reservas de tu página entran solas a ARGOS, por confirmar, y te avisamos por correo.">
      @if (error(); as err) {
        <app-empty-state kind="error" title="No pudimos cargar las claves" [message]="err" />
      } @else if (keys()) {
        @if (created(); as k) {
          <div class="fresh surface-lead" role="status">
            <p class="text-[14px] font-bold text-primary">Copia ahora la clave de «{{ k.name }}»: no se vuelve a mostrar.</p>
            <code class="key">{{ k.key }}</code>
            <div class="flex items-center gap-2">
              <app-button size="sm" (pressed)="copy(k.key, 'Clave copiada.')"><app-icon name="copy" [size]="15" /> Copiar clave</app-button>
              <app-button size="sm" variant="ghost" (pressed)="created.set(null)">Ya la guardé</app-button>
            </div>
          </div>
        }
        @if (active().length) {
          <ul>
            @for (k of active(); track k.id) {
              <li class="row group">
                <app-ink-icon name="key" [size]="36" />
                <span class="min-w-0 flex-1 basis-[200px]">
                  <b class="block truncate text-[14px] font-bold text-primary">{{ k.name }}</b>
                  <span class="block text-[13px] text-text-body">{{ k.last_used_at ? 'Último uso ' + (k.last_used_at | date: "d 'de' MMMM, HH:mm") : 'Todavía sin usar' }} · <span class="font-mono text-[12px]">{{ k.prefix }}…</span></span>
                </span>
                <button type="button" class="link-action is-quiet" [disabled]="busy() === k.id" [attr.aria-label]="'Revocar ' + k.name" (click)="revoke(k)">Revocar</button>
              </li>
            }
          </ul>
        }
        @if (adding()) {
          <form class="mt-5 flex max-w-[560px] flex-wrap items-start gap-3" novalidate (submit)="$event.preventDefault(); create()" (keydown.escape)="adding.set(false)">
            <div class="min-w-0 flex-1 basis-[240px]">
              <app-form-field label="Dónde se usa" for="ak-name" [error]="nameError()"><app-input inputId="ak-name" [compact]="true" placeholder="Página web" [maxlength]="64" [(value)]="name" /></app-form-field>
            </div>
            <div class="flex gap-2 sm:pt-[24px]">
              <app-button type="submit" [loading]="busy() === 'create'">Crear clave</app-button>
              <app-button variant="ghost" (pressed)="adding.set(false)">Cancelar</app-button>
            </div>
          </form>
        } @else if (active().length) {
          <button type="button" class="link-action mt-4" (click)="open()">Conectar otro sitio</button>
        } @else {
          <div class="group flex flex-wrap items-center gap-x-5 gap-y-3">
            <app-ink-icon name="key" [size]="52" />
            <p class="min-w-0 flex-1 basis-[220px] text-[14px] leading-relaxed text-text-body"><b class="block text-primary">Tu página aún no está conectada.</b> Crea una clave y pásasela a quien programa el sitio.</p>
            <app-button (pressed)="open()">Crear clave</app-button>
          </div>
        }
        @if (revoked().length) {
          <details class="mt-5 text-[13px] text-text-body">
            <summary class="cursor-pointer font-bold">Revocadas ({{ revoked().length }})</summary>
            <ul class="mt-2 space-y-1">@for (k of revoked(); track k.id) { <li>{{ k.name }}, el {{ k.revoked_at | date: "d 'de' MMMM" }}</li> }</ul>
          </details>
        }

        <details class="dev">
          <summary>Para quien programa tu sitio</summary>
          <p>Una petición por reserva. Responde con el código de la reserva; el máximo es de 60 por minuto con cada clave.</p>
          <div class="relative">
            <pre tabindex="0" aria-label="Ejemplo de petición">{{ snippet }}</pre>
            <button type="button" class="copy" (click)="copy(snippet, 'Ejemplo copiado.')"><app-icon name="copy" [size]="14" /> Copiar</button>
          </div>
        </details>
      } @else {
        <div class="skeleton h-[96px] !rounded-card"></div>
      }
    </app-setting-section>

    @if (canChannels) {
      <app-setting-section title="Airbnb, Booking y otros" hint="Sus calendarios se conectan por iCal, uno por propiedad.">
        <div class="group flex flex-wrap items-center gap-x-5 gap-y-3">
          <app-ink-icon name="suitcase" [size]="52" />
          <p class="min-w-0 flex-1 basis-[220px] text-[14px] leading-relaxed text-text-body">Cada canal bloquea sus fechas en el calendario de ARGOS, para que nadie reserve dos veces la misma noche.</p>
          <a routerLink="/reservas" [queryParams]="{ tab: 'canales' }" class="link-action">Abrir canales e iCal</a>
        </div>
      </app-setting-section>
    }
  `,
  styles: `
    :host { display: block; max-width: 1440px; margin-top: -10px; }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 14px 0; border-bottom: 1px solid var(--color-border-card); }
    .row:first-child { padding-top: 0; }
    .fresh { display: grid; gap: 12px; margin-bottom: 20px; padding: 18px 20px; }
    .key { overflow-wrap: anywhere; font-family: var(--font-mono); font-size: 14px; line-height: 1.6; color: var(--color-primary); }
    .dev { margin-top: 28px; font-size: 13px; color: var(--color-text-body); }
    .dev summary { cursor: pointer; font-weight: 700; color: var(--color-primary); }
    .dev p { margin: 10px 0; max-width: 62ch; line-height: 1.5; }
    pre { overflow-x: auto; padding: 16px 18px; border-radius: 10px; background: var(--color-primary-deep); font-family: var(--font-mono); font-size: 12.5px; line-height: 1.65; color: rgb(255 255 255 / 0.92); }
    .copy { position: absolute; top: 10px; right: 10px; display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 10px; border-radius: 6px; background: #fff; font-size: 12px; font-weight: 700; color: var(--color-primary); }
    @media (max-width: 639px) { pre { padding-top: 52px; } }
  `,
})
export class ApiKeysPanelComponent {
  private readonly api = inject(BillingApi);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  private readonly session = inject(SessionStore);

  protected readonly canChannels = this.session.can('reservations.manage') && !!this.session.tenant()?.features?.['reservations'];
  protected readonly snippet = example(new URL(`${inject(API_BASE_URL)}/api/v1/public/reservations`, location.origin).href);
  protected readonly keys = signal<readonly ApiKey[] | null>(null);
  protected readonly active = computed(() => (this.keys() ?? []).filter((k) => !k.revoked_at));
  protected readonly revoked = computed(() => (this.keys() ?? []).filter((k) => k.revoked_at));
  protected readonly adding = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal<string | null>(null);
  protected readonly name = signal('');
  protected readonly nameError = signal<string | null>(null);
  protected readonly created = signal<{ readonly name: string; readonly key: string } | null>(null);

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.keys.set(await this.api.apiKeys());
    } catch (e) {
      this.error.set(toApiError(e).detail);
    }
  }

  protected open(): void {
    this.name.set('');
    this.nameError.set(null);
    this.adding.set(true);
    setTimeout(() => document.getElementById('ak-name')?.focus());
  }

  protected async create(): Promise<void> {
    const name = this.name().trim();
    if (name.length < 2) {
      this.nameError.set('Ponle un nombre que diga dónde se usa.');
      return;
    }
    this.nameError.set(null);
    this.busy.set('create');
    try {
      const k = await this.api.createApiKey(name);
      this.created.set({ name: k.name, key: k.key });
      this.keys.update((l) => [k, ...(l ?? [])]);
      this.adding.set(false);
    } catch (e) {
      const err = toApiError(e);
      this.nameError.set(err.errors[0]?.message ?? err.detail);
    } finally {
      this.busy.set(null);
    }
  }

  protected async revoke(k: ApiKey): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Revocar «${k.name}»`,
      message: 'Deja de funcionar al momento: el sitio que la usa ya no podrá mandar reservas hasta que le pongas una nueva.',
      confirmLabel: 'Revocar',
      tone: 'danger',
    });
    if (!ok) return;
    this.busy.set(k.id);
    try {
      const r = await this.api.revokeApiKey(k.id);
      this.keys.update((l) => (l ?? []).map((x) => (x.id === r.id ? r : x)));
      this.toast.show(`Revocaste «${k.name}».`);
    } catch (e) {
      this.toast.error(toApiError(e).detail);
    } finally {
      this.busy.set(null);
    }
  }

  protected async copy(text: string, done: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.toast.success(done);
    } catch {
      this.toast.error('No pudimos copiar: selecciónala y cópiala a mano.');
    }
  }
}

/** Petición de ejemplo con fechas que siempre quedan por delante. */
function example(url: string): string {
  const day = (n: number) => toDayKey(addDays(new Date(), n));
  return `curl -X POST ${url} \\
  -H "X-Api-Key: TU_CLAVE" \\
  -H "Content-Type: application/json" \\
  -d '{
    "property_code": "CODIGO",
    "check_in_date": "${day(14)}",
    "check_out_date": "${day(17)}",
    "guest": { "full_name": "Ana López", "email": "ana@correo.com" }
  }'`;
}
