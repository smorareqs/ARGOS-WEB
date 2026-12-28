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
import { LeadPanelComponent } from '../../../../shared/molecules/lead-panel/lead-panel.component';
import { PHOTOS } from '../../../../shared/media/photos';
import { addDays, toDayKey } from '../../../../shared/utils/time';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Integraciones: por dónde entran reservas a ARGOS. El sitio web de la empresa
 * usa una clave API (fase06.md §4.1), que se muestra completa una sola vez;
 * Airbnb y Booking se conectan por iCal desde Reservas.
 */
@Component({
  selector: 'app-api-keys-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, ButtonComponent, IconComponent, InkIconComponent, InputComponent, FormFieldComponent, EmptyStateComponent, LeadPanelComponent],
  template: `
    <app-lead-panel [photo]="photo" [title]="tr('Tu sitio web')" [hint]="tr('Las reservas de tu página entran solas a ARGOS, por confirmar, y te avisamos por correo.')">
      <div class="box on-light">
      @if (error(); as err) {
        <app-empty-state kind="error" [title]="tr('No pudimos cargar las claves')" [message]="err" />
      } @else if (keys()) {
        @if (created(); as k) {
          <div class="fresh" role="status">
            <p class="text-[14px] font-bold text-primary">{{ tr('Copia ahora la clave de «{0}»: no se vuelve a mostrar.', k.name) }}</p>
            <code data-private class="key">{{ k.key }}</code>
            <div class="flex items-center gap-2">
              <app-button size="sm" (pressed)="copy(k.key, tr('Clave copiada.'))"><app-icon name="copy" [size]="15" /> {{ tr('Copiar clave') }}</app-button>
              <app-button size="sm" variant="ghost" (pressed)="created.set(null)">{{ tr('Ya la guardé') }}</app-button>
            </div>
          </div>
        }
        @if (active().length) {
          <ul>
            @for (k of active(); track k.id) {
              <li class="row group">
                <app-ink-icon name="key" [size]="32" />
                <span class="min-w-0 flex-1 basis-[200px]">
                  <b class="block truncate text-[14px] font-bold text-primary">{{ k.name }}</b>
                  <span class="block text-[13px] text-text-body">{{ k.last_used_at ? tr('Último uso {0}', (k.last_used_at | date: tr("d 'de' MMMM, HH:mm"))) : tr('Todavía sin usar') }} · <span class="font-mono text-[12px]">{{ k.prefix }}…</span></span>
                </span>
                <button type="button" class="link-action is-quiet" [disabled]="busy() === k.id" [attr.aria-label]="tr('Revocar {0}', k.name)" (click)="revoke(k)">{{ tr('Revocar') }}</button>
              </li>
            }
          </ul>
        }
        @if (adding()) {
          <form class="mt-5 flex max-w-[560px] flex-wrap items-start gap-3" novalidate (submit)="$event.preventDefault(); create()" (keydown.escape)="adding.set(false)">
            <div class="min-w-0 flex-1 basis-[240px]">
              <app-form-field [label]="tr('Dónde se usa')" for="ak-name" [error]="nameError()"><app-input inputId="ak-name" [compact]="true" [placeholder]="tr('Página web')" [maxlength]="64" [(value)]="name" /></app-form-field>
            </div>
            <div class="flex gap-2 sm:pt-[24px]">
              <app-button type="submit" [loading]="busy() === 'create'">{{ tr('Crear clave') }}</app-button>
              <app-button variant="ghost" (pressed)="adding.set(false)">{{ tr('Cancelar') }}</app-button>
            </div>
          </form>
        } @else if (active().length) {
          <button type="button" class="link-action mt-4" (click)="open()">{{ tr('Conectar otro sitio') }}</button>
        } @else {
          <div class="empty group">
            <app-ink-icon name="key" [size]="40" />
            <p class="min-w-0 flex-1 basis-[220px] text-[14px] leading-relaxed text-text-body"><b class="block text-primary">{{ tr('Tu página aún no está conectada.') }}</b> {{ tr('Crea una clave y pásasela a quien programa el sitio.') }}</p>
            <app-button (pressed)="open()">{{ tr('Crear clave') }}</app-button>
          </div>
        }
        @if (revoked().length) {
          <details class="mt-5 text-[13px] text-text-body">
            <summary class="cursor-pointer font-bold">{{ tr('Revocadas ({0})', revoked().length) }}</summary>
            <ul class="mt-2 space-y-1">@for (k of revoked(); track k.id) { <li>{{ tr('{0}, el {1}', k.name, (k.revoked_at | date: tr("d 'de' MMMM"))) }}</li> }</ul>
          </details>
        }
      } @else {
        <div class="skeleton h-[96px] !rounded-card"></div>
      }
      </div>
    </app-lead-panel>

    <div class="two" [class.is-one]="!canChannels">
      @if (canChannels) {
        <section [attr.aria-label]="tr('Airbnb, Booking y otros')">
          <h2 class="section-title">{{ tr('Airbnb, Booking y otros') }}</h2>
          <p class="say">{{ tr('Sus calendarios se conectan por iCal, uno por propiedad.') }} {{ tr('Cada canal bloquea sus fechas en el calendario de ARGOS, para que nadie reserve dos veces la misma noche.') }}</p>
          <a routerLink="/reservas" [queryParams]="{ tab: 'canales' }" class="link-action mt-5 inline-block !text-[15px]">{{ tr('Abrir canales e iCal') }}</a>
        </section>
      }
      <section class="min-w-0" [attr.aria-label]="tr('Para quien programa tu sitio')">
        <h2 class="section-title">{{ tr('Para quien programa tu sitio') }}</h2>
        <p class="say">{{ tr('Una petición por reserva. Responde con el código de la reserva; el máximo es de 60 por minuto con cada clave.') }}</p>
        <div class="relative mt-5">
          <pre tabindex="0" [attr.aria-label]="tr('Ejemplo de petición')">{{ snippet }}</pre>
          <button type="button" class="copy" (click)="copy(snippet, tr('Ejemplo copiado.'))"><app-icon name="copy" [size]="14" /> {{ tr('Copiar') }}</button>
        </div>
      </section>
    </div>
  `,
  styles: `
    :host { display: block; }
    .box { max-width: 860px; margin-top: clamp(28px, 3vw, 64px); padding: 20px; border-radius: 10px; background: var(--color-surface); color: var(--color-text-body); }
    .empty { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 20px; }
    .two { display: grid; gap: 44px; margin-top: 40px; }
    .say { margin-top: 10px; max-width: 58ch; font-size: 15px; line-height: 1.6; color: var(--color-text-body); }
    @media (min-width: 640px) { .box { padding: 24px 28px; } }
    @media (min-width: 1024px) { .two { margin-top: 48px; } .two:not(.is-one) { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: clamp(48px, 5vw, 110px); } }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 14px 0; border-bottom: 1px solid rgb(var(--primary-rgb) / 0.12); }
    .row:first-child { padding-top: 0; }
    .fresh { display: grid; gap: 12px; margin-bottom: 20px; padding: 18px 20px; border-radius: 10px; background: rgb(var(--primary-rgb) / 0.06); }
    .key { overflow-wrap: anywhere; font-family: var(--font-mono); font-size: 14px; line-height: 1.6; color: var(--color-primary); }
    pre { overflow-x: auto; padding: 16px 18px; border-radius: 10px; background: var(--color-primary-deep); font-family: var(--font-mono); font-size: 12.5px; line-height: 1.65; color: rgb(255 255 255 / 0.92); }
    .copy { position: absolute; top: 10px; right: 10px; display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 10px; border-radius: 6px; background: #fff; font-size: 12px; font-weight: 700; color: var(--color-primary); }
    @media (max-width: 639px) { pre { padding-top: 52px; } }
  `,
})
export class ApiKeysPanelComponent {
  protected readonly tr = tr;
  private readonly api = inject(BillingApi);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  private readonly session = inject(SessionStore);

  protected readonly photo = PHOTOS.lakeRoom;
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
      this.nameError.set(tr('Ponle un nombre que diga dónde se usa.'));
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
      title: tr('Revocar «{0}»', k.name),
      message: tr('Deja de funcionar al momento: el sitio que la usa ya no podrá mandar reservas hasta que le pongas una nueva.'),
      confirmLabel: tr('Revocar'),
      tone: 'danger',
    });
    if (!ok) return;
    this.busy.set(k.id);
    try {
      const r = await this.api.revokeApiKey(k.id);
      this.keys.update((l) => (l ?? []).map((x) => (x.id === r.id ? r : x)));
      this.toast.show(tr('Revocaste «{0}».', k.name));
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
      this.toast.error(tr('No pudimos copiar: selecciónala y cópiala a mano.'));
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
