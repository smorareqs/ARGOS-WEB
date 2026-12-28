import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, JsonPipe } from '@angular/common';
import { toApiError } from '../../../../core/http/api-error';
import { ToastService } from '../../../../core/services/toast.service';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent, IconName } from '../../../../shared/atoms/icon/icon.component';
import { SelectComponent, SelectOption } from '../../../../shared/atoms/select/select.component';
import { SpinnerComponent } from '../../../../shared/atoms/spinner/spinner.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { SegmentOption, SegmentedComponent } from '../../../../shared/molecules/segmented/segmented.component';
import { PlatformApi, PlatformAuditEntry, PlatformTenant } from '../../services/platform-api.service';
import { tr } from '../../../../core/i18n/i18n';

const PAGE = 100;

const ACTIONS: Record<string, { readonly label: string; readonly icon: IconName; readonly tone: string }> = {
  'tenant.created': { label: tr('Alta de empresa'), icon: 'plus', tone: 'bg-success-soft text-success' },
  'tenant.updated': { label: tr('Cambio de empresa'), icon: 'settings', tone: 'bg-info-soft text-primary' },
  'tenant.suspended': { label: tr('Empresa suspendida'), icon: 'ban', tone: 'bg-warning-soft text-warning' },
  'tenant.reactivated': { label: tr('Empresa reactivada'), icon: 'refresh', tone: 'bg-success-soft text-success' },
  'demo.requested': { label: tr('Solicitud de demo'), icon: 'mail', tone: 'bg-info-soft text-primary' },
  'plan.created': { label: tr('Plan nuevo'), icon: 'plus', tone: 'bg-success-soft text-success' },
  'plan.updated': { label: tr('Cambio de plan'), icon: 'badge', tone: 'bg-info-soft text-primary' },
  'billing.trial_started': { label: tr('Prueba iniciada'), icon: 'clock', tone: 'bg-info-soft text-primary' },
  'billing.plan_changed': { label: tr('La empresa cambió de plan'), icon: 'badge', tone: 'bg-info-soft text-primary' },
  'billing.invoice_issued': { label: tr('Factura emitida'), icon: 'file', tone: 'bg-info-soft text-primary' },
  'billing.payment_succeeded': { label: tr('Pago recibido'), icon: 'check-circle', tone: 'bg-success-soft text-success' },
  'billing.payment_failed': { label: tr('Cobro rechazado'), icon: 'alert-triangle', tone: 'bg-warning-soft text-warning' },
  'billing.cancel_scheduled': { label: tr('Cancelación pedida'), icon: 'ban', tone: 'bg-warning-soft text-warning' },
  'billing.cancel_undone': { label: tr('Sigue con el plan'), icon: 'undo', tone: 'bg-success-soft text-success' },
  'billing.reactivated': { label: tr('Suscripción reactivada'), icon: 'refresh', tone: 'bg-success-soft text-success' },
  'billing.status_changed': { label: tr('Cambio de estado de la suscripción'), icon: 'clock', tone: 'bg-info-soft text-primary' },
};

const SUB_STATUS: Record<string, string> = {
  trialing: tr('en prueba'), active: tr('al día'), past_due: tr('con pago vencido'), suspended: tr('en solo lectura'), cancelled: tr('terminada'),
};

/**
 * Screen · Bitácora de la plataforma (W-P4): quién dio de alta, cambió,
 * suspendió o reactivó cada empresa, desde qué IP y con qué datos. Solo
 * inserciones (fase01.md §3.3 platform_audit_log).
 */
@Component({
  selector: 'app-platform-audit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, JsonPipe, PageHeaderComponent, ButtonComponent, IconComponent, SelectComponent, SpinnerComponent, EmptyStateComponent, SegmentedComponent],
  template: `
    <app-page-header [eyebrow]="tr('Administración ARGOS')" [title]="tr('Bitácora de plataforma')" [subtitle]="tr('Cada cambio sobre las empresas, con quién lo hizo y cuándo.')" />

    <div class="mb-5 mt-6 flex flex-wrap items-center gap-3">
      <div class="w-full sm:w-[260px]">
        <app-select [options]="tenantOptions()" [value]="tenant()" (valueChange)="setTenant($event)" [ariaLabel]="tr('Empresa')" />
      </div>
      <app-segmented [options]="kinds" [value]="kind()" (valueChange)="setKind($event)" [ariaLabel]="tr('Tipo de acción')" [compact]="true" />
    </div>

    @if (loading() && !entries().length) {
      <div class="flex items-center gap-3 py-16 text-[13px] text-text-secondary"><app-spinner [size]="18" /> {{ tr('Cargando la bitácora…') }}</div>
    } @else if (!entries().length) {
      <app-empty-state kind="done" [title]="tr('Sin registros con ese filtro')" [message]="tr('Las altas, cambios y suspensiones de empresas aparecen aquí.')" />
    } @else {
      <ol class="overflow-hidden rounded-card border border-border-card bg-surface shadow-e1">
        @for (e of entries(); track e.id) {
          <li class="border-b border-divider last:border-0">
            <button type="button" class="row flex w-full items-start gap-4 px-5 py-4 text-left" [attr.aria-expanded]="open() === e.id" (click)="toggle(e.id)">
              <span class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-tile" [class]="meta(e).tone">
                <app-icon [name]="meta(e).icon" [size]="17" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="flex flex-wrap items-baseline gap-x-2">
                  <span class="text-[13.5px] font-bold text-primary">{{ meta(e).label }}</span>
                  <span class="text-[13px] text-text-body">{{ subject(e) }}</span>
                </span>
                <span class="block truncate text-[12px] text-text-secondary">
                  {{ e.actor_name ?? tr('Sistema') }}@if (e.ip) { · {{ e.ip }} } · {{ summary(e) }}
                </span>
              </span>
              <span class="tabular shrink-0 text-right text-[12px] text-text-secondary">
                {{ e.created_at | date: 'd MMM, HH:mm' }}
              </span>
            </button>
            @if (open() === e.id) {
              <pre class="reveal-soft mx-5 mb-4 overflow-x-auto rounded-field bg-background p-3 font-mono text-[11.5px] leading-relaxed text-text-body">{{ e.metadata | json }}</pre>
            }
          </li>
        }
      </ol>
      @if (more()) {
        <div class="mt-4 flex justify-center">
          <app-button variant="tertiary" [loading]="loading()" (pressed)="next()">{{ tr('Ver más') }}</app-button>
        </div>
      }
    }
  `,
  styles: `
    :host { display: block; }
    .row { transition: background-color var(--dur-fast); }
    .row:hover { background: color-mix(in srgb, var(--color-background) 60%, white); }
  `,
})
export class PlatformAuditComponent {
  protected readonly tr = tr;
  private readonly api = inject(PlatformApi);
  private readonly toast = inject(ToastService);

  protected readonly kinds: readonly SegmentOption[] = [
    { value: '', label: tr('Todo') },
    { value: 'tenant.created', label: tr('Altas') },
    { value: 'tenant.suspended', label: tr('Suspensiones') },
    { value: 'tenant.updated', label: tr('Cambios') },
  ];
  protected readonly entries = signal<readonly PlatformAuditEntry[]>([]);
  protected readonly tenants = signal<readonly PlatformTenant[]>([]);
  protected readonly loading = signal(true);
  protected readonly more = signal(false);
  protected readonly open = signal<string | null>(null);
  protected readonly tenant = signal('');
  protected readonly kind = signal('');

  protected readonly tenantOptions = computed<SelectOption[]>(() => [
    { value: '', label: tr('Todas las empresas') },
    ...this.tenants().map((t) => ({ value: t.id, label: t.name })),
  ]);

  constructor() {
    void this.load(true);
    this.api.tenants().then((list) => this.tenants.set(list), () => undefined);
  }

  protected meta(e: PlatformAuditEntry) {
    return ACTIONS[e.action] ?? { label: e.action, icon: 'logbook' as IconName, tone: 'bg-background text-primary' };
  }

  /** De qué trata el registro: la empresa o, en los cambios del catálogo, el plan. */
  protected subject(e: PlatformAuditEntry): string {
    if (e.tenant_name) return e.tenant_name;
    const m = e.metadata as { name?: string; key?: string; company?: string; after?: { name?: string } };
    if (e.entity === 'demo_request') return m.company ?? '';
    if (e.entity !== 'plan') return tr('Empresa eliminada');
    return m.name ?? m.after?.name ?? m.key ?? tr('Plan');
  }

  protected summary(e: PlatformAuditEntry): string {
    const m = e.metadata as Record<string, unknown>;
    if (e.action === 'tenant.created') {
      const admin = m['admin_email'] as string | undefined;
      const how = m['admin'] === 'invited' ? tr('invitación enviada') : tr('ya tenía cuenta');
      return admin ? tr('Administración: {0} ({1})', admin, how) : tr('Sin persona administradora');
    }
    const text = (k: string) => (typeof m[k] === 'string' || typeof m[k] === 'number' ? String(m[k]) : '');
    switch (e.action) {
      case 'demo.requested':
        return [text('full_name'), text('email'), text('phone'), tr('{0} propiedades', text('properties'))].filter(Boolean).join(' · ');
      case 'plan.created':
        return tr('Clave: {0}', text('key'));
      case 'plan.updated': {
        const was = m['before'] as Record<string, unknown> | undefined;
        const now = m['after'] as Record<string, unknown> | undefined;
        const out: string[] = [];
        const differs = (k: string) => JSON.stringify(was?.[k]) !== JSON.stringify(now?.[k]);
        if (differs('name')) out.push(tr('nombre: {0}', now?.['name']));
        if (differs('price_monthly') || differs('price_yearly')) out.push(tr('precios'));
        if (differs('limits')) out.push(tr('límites y módulos'));
        if (differs('is_active')) out.push(now?.['is_active'] ? tr('activado') : tr('desactivado'));
        return out.length ? out.join(' · ') : tr('Sin cambios visibles');
      }
      case 'billing.plan_changed':
        return tr('De {0} a {1}', text('from'), text('to'));
      case 'billing.status_changed':
        return tr('De {0} a {1}', SUB_STATUS[text('from')] ?? text('from'), SUB_STATUS[text('to')] ?? text('to'));
      case 'billing.invoice_issued':
      case 'billing.payment_succeeded':
      case 'billing.payment_failed':
        return [tr('Factura {0}', text('number')), text('reason')].filter(Boolean).join(' · ');
      case 'billing.trial_started':
        return tr('{0} días de prueba', text('days'));
    }
    const before = m['before'] as Record<string, unknown> | undefined;
    const after = m['after'] as Record<string, unknown> | undefined;
    if (before && after) {
      const changes: string[] = [];
      if (before['name'] !== after['name']) changes.push(tr('nombre: {0}', after['name']));
      if (JSON.stringify(before['features']) !== JSON.stringify(after['features'])) changes.push(tr('módulos'));
      if (after['feedback_enabled'] !== undefined && before['feedback_enabled'] !== after['feedback_enabled']) changes.push(after['feedback_enabled'] ? tr('botón de sugerencias prendido') : tr('botón de sugerencias apagado'));
      if (before['is_active'] !== after['is_active']) changes.push(after['is_active'] ? tr('activada') : tr('suspendida'));
      return changes.length ? changes.join(' · ') : tr('Sin cambios visibles');
    }
    return tr('Ver detalle');
  }

  protected toggle(id: string): void {
    this.open.set(this.open() === id ? null : id);
  }

  protected setTenant(id: string): void {
    this.tenant.set(id);
    void this.load(true);
  }

  protected setKind(kind: string): void {
    this.kind.set(kind);
    void this.load(true);
  }

  protected next(): void {
    void this.load(false);
  }

  private async load(reset: boolean): Promise<void> {
    this.loading.set(true);
    try {
      const page = await this.api.audit({
        tenant_id: this.tenant() || undefined,
        action: this.kind() || undefined,
        limit: PAGE,
        offset: reset ? 0 : this.entries().length,
      });
      this.entries.set(reset ? page.items : [...this.entries(), ...page.items]);
      this.more.set(page.items.length === PAGE);
    } catch (e) {
      this.toast.error(toApiError(e).detail);
    } finally {
      this.loading.set(false);
    }
  }
}
