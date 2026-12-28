import { ChangeDetectionStrategy, Component, Injectable, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { DatePipe, JsonPipe } from '@angular/common';
import { Router } from '@angular/router';
import { AuditApi, AuditRecord, auditPhrase, deviceOf } from '../../../../core/http/audit-api';
import { toApiError } from '../../../../core/http/api-error';
import { AuditChange, auditChanges } from '../../models/audit-changes';
import { initials } from '../../../../core/store/session.store';
import { PageHeaderComponent } from '../../../../shared/molecules/page-header/page-header.component';
import { DemoDataNoteComponent } from '../../../../shared/molecules/demo-data-note/demo-data-note.component';
import { FilterChipsComponent } from '../../../../shared/molecules/filter-chips/filter-chips.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { downloadCsv } from '../../../../shared/utils/csv';
import { dayKey } from '../../../../shared/utils/time';
import { tr } from '../../../../core/i18n/i18n';

/** Chips de la bitácora: qué entidades junta cada uno. Lo que no esté aquí va a "Otros". */
const KINDS: Record<string, { readonly label: string; readonly entities: readonly string[] }> = {
  property: { label: tr('Propiedades'), entities: ['property', 'building', 'lock_device'] },
  checklist_template: { label: tr('Checklists'), entities: ['checklist_template'] },
  task: { label: tr('Tareas'), entities: ['task'] },
  reservation: { label: tr('Reservas'), entities: ['reservation', 'booking_channel', 'ical_feed'] },
  guest: { label: tr('Huéspedes'), entities: ['guest'] },
  maintenance_ticket: { label: tr('Mantenimiento'), entities: ['maintenance_ticket', 'asset', 'maintenance_plan', 'vendor'] },
  inventory: { label: tr('Inventario'), entities: ['inventory_item', 'inventory_movement', 'inventory_discrepancy', 'restock_request', 'warehouse'] },
  shared_area: { label: tr('Áreas y parqueos'), entities: ['shared_area', 'shared_area_booking', 'parking_spot', 'parking_assignment'] },
  membership: { label: tr('Equipo y roles'), entities: ['membership', 'user', 'invitation', 'role', 'employee'] },
  shift: { label: tr('Turnos y permisos'), entities: ['shift_template', 'roster', 'attendance_record', 'employee_request'] },
  payroll_period: { label: tr('Nómina'), entities: ['payroll_period', 'payroll_entry', 'payroll_settings'] },
  evaluation: { label: tr('Evaluaciones y faltas'), entities: ['evaluation', 'evaluation_template', 'disciplinary_action'] },
  goal: { label: tr('Metas'), entities: ['goal', 'incentive_award'] },
  alert: { label: tr('Alertas'), entities: ['alert', 'security_alarm'] },
  tenant: { label: tr('Empresa y pagos'), entities: ['tenant', 'subscription', 'plan', 'invoice', 'api_key', 'demo_request'] },
};
const KIND_OF: Record<string, string> = Object.fromEntries(Object.entries(KINDS).flatMap(([k, v]) => v.entities.map((e) => [e, k])));

/** Fila lista para mostrar: la del backend más su frase y su dispositivo. */
interface AuditRow extends AuditRecord {
  readonly actor: string;
  readonly summary: string;
  readonly device: string;
  readonly changes: readonly AuditChange[];
}

/** Tienda de Bitácora (W-N1): solo lectura, por rango de fechas. */
@Injectable()
export class AuditStore {
  private readonly api = inject(AuditApi);
  private readonly _items = signal<readonly AuditRow[]>([]);
  private readonly _loading = signal(true);
  private readonly _error = signal<string | null>(null);
  private readonly _truncated = signal(false);
  readonly items = this._items.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  /** Hay más filas que las que trajimos (el rango es muy amplio). */
  readonly truncated = this._truncated.asReadonly();

  /** Carga [from, to] en días locales (AAAA-MM-DD, ambos incluidos). */
  async load(from: string, to: string): Promise<void> {
    this._loading.set(true);
    this._error.set(null);
    const max = 2000;
    try {
      const end = new Date(`${to}T00:00:00`);
      end.setDate(end.getDate() + 1);
      const rows = await this.api.all({ from: new Date(`${from}T00:00:00`).toISOString(), to: end.toISOString() }, max);
      this._truncated.set(rows.length >= max);
      this._items.set(
        rows.map((r) => ({ ...r, actor: r.actor_name ?? tr('Sistema'), summary: auditPhrase(r), device: deviceOf(r.user_agent), changes: auditChanges(r) })),
      );
    } catch (err) {
      this._error.set(toApiError(err).detail);
    } finally {
      this._loading.set(false);
    }
  }
}

/**
 * Screen · Bitácora (W-N1): quién hizo qué, cuándo y desde dónde. Filas
 * agrupadas por día; cada una se abre para leer qué cambió, campo por campo y
 * en palabras. La acción interna, la IP y el registro completo quedan en
 * "Datos técnicos". Exporta lo filtrado a CSV. Lee `GET /audit`.
 */
@Component({
  selector: 'app-audit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, JsonPipe, PageHeaderComponent, DemoDataNoteComponent, FilterChipsComponent, EmptyStateComponent, ButtonComponent, IconComponent, InputComponent, SelectComponent, AvatarComponent],
  providers: [AuditStore],
  template: `
    <app-page-header [title]="tr('Bitácora')" [eyebrow]="tr('Control')" [subtitle]="tr('Quién hizo qué y cuándo. Toca una línea para ver qué cambió.')">
      <app-button variant="tertiary" [disabled]="!filtered().length" (pressed)="exportCsv()"><app-icon name="arrow-up-right" [size]="16" /> {{ tr('Exportar CSV') }}</app-button>
    </app-page-header>
    <app-demo-data-note module="audit" [label]="tr('Bitácora')" />

    <div class="toolbar-glass sticky top-16 z-20 -mx-2 rounded-card px-2 py-2.5">
      <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
        <app-input class="min-w-0 flex-1" type="search" icon="search" [compact]="true" [placeholder]="tr('Buscar acción, persona o propiedad')" [ariaLabel]="tr('Buscar en la bitácora')" [(value)]="search" />
        <app-select class="w-full lg:w-[220px]" [compact]="true" [options]="actorOptions()" [value]="actor() ?? 'all'" (changed)="go({ actor: $event === 'all' ? null : $event })" [ariaLabel]="tr('Persona')" />
        <div class="flex items-center gap-2">
          <input type="date" class="field-native !w-[150px]" [attr.aria-label]="tr('Desde')" [max]="to()" [value]="from()" (change)="go({ desde: $any($event.target).value || null })" />
          <span class="text-text-secondary">–</span>
          <input type="date" class="field-native !w-[150px]" [attr.aria-label]="tr('Hasta')" [min]="from()" [max]="today" [value]="to()" (change)="go({ hasta: $any($event.target).value || null })" />
        </div>
      </div>
      <app-filter-chips class="mt-3 block" [options]="entityChips()" [value]="entidad() ?? 'all'" (valueChange)="go({ entidad: $event === 'all' ? null : $event })" [ariaLabel]="tr('Entidad')" />
    </div>

    <div class="mt-4">
      @if (store.error(); as err) {
        <div class="rounded-card border border-border-card bg-surface"><app-empty-state kind="error" [title]="tr('No pudimos cargar la bitácora')" [message]="err" /></div>
      } @else if (store.loading()) {
        <div class="skeleton h-[420px] !rounded-card"></div>
      } @else {
        @for (g of groups(); track g.day) {
          <h2 class="mb-2 mt-6 text-[15px] font-bold text-primary first-letter:uppercase first:mt-0">{{ asDate(g.day) | date: 'EEEE d MMMM' }}</h2>
          <ul class="overflow-hidden rounded-card border border-border-card bg-surface shadow-e1">
            @for (e of g.items; track e.id; let i = $index) {
              <li class="reveal-soft border-b border-divider last:border-0" [style.--i]="i">
                <button type="button" class="erow flex w-full items-center gap-3 px-4 py-3 text-left" [attr.aria-expanded]="open() === e.id" (click)="open.set(open() === e.id ? null : e.id)">
                  <span class="tabular w-12 shrink-0 text-[12px] text-text-secondary">{{ e.created_at | date: 'HH:mm' }}</span>
                  <app-avatar [initials]="ini(e.actor)" [name]="e.actor" [size]="34" />
                  <span class="min-w-0 flex-1">
                    <span class="line-clamp-2 text-[14px] leading-snug text-text-body"><b class="text-primary">{{ e.actor }}</b> {{ lower(e.summary) }}</span>
                    @if (e.property_name && e.entity !== 'property') { <span class="block truncate text-[12.5px] text-text-secondary">{{ e.property_name }}</span> }
                  </span>
                  <app-icon name="chevron-down" [size]="16" class="chev shrink-0 text-text-muted" [class.is-open]="open() === e.id" />
                </button>
                @if (open() === e.id) {
                  <div class="detail reveal-soft">
                    @if (e.changes.length) {
                      <dl>
                        @for (c of e.changes; track c.label + $index) {
                          <div class="line">
                            <dt>{{ c.label }}</dt>
                            <dd>
                              @if (e.before && e.after) {
                                <span class="was">{{ c.before ?? tr('Vacío') }}</span>
                                <app-icon name="arrow-right" [size]="14" class="shrink-0 text-text-secondary" />
                              }
                              <b>{{ (e.after ? c.after : c.before) ?? tr('Vacío') }}</b>
                            </dd>
                          </div>
                        }
                      </dl>
                    } @else {
                      <p class="py-2 text-[13.5px] text-text-body">{{ e.before || e.after ? tr('Este movimiento no cambió datos que se puedan leer aquí.') : tr('Solo se consultó: no cambió ningún dato.') }}</p>
                    }
                    <details class="tech">
                      <summary>{{ tr('Datos técnicos') }}</summary>
                      <p>{{ tr('{0} · {1} · IP {2} · {3}', e.actor_role ?? tr('Sin rol en la empresa'), e.device, e.ip ?? '—', (e.created_at | date: 'd MMM y, HH:mm:ss')) }} · <span class="font-mono">{{ e.action }}</span></p>
                      @if (e.before) { <h3>{{ tr('Antes') }}</h3><pre class="code">{{ e.before | json }}</pre> }
                      @if (e.after) { <h3>{{ tr('Después') }}</h3><pre class="code">{{ e.after | json }}</pre> }
                    </details>
                  </div>
                }
              </li>
            }
          </ul>
        } @empty {
          <div class="rounded-card border border-border-card bg-surface"><app-empty-state kind="search" [title]="tr('Nada en ese rango')" [message]="tr('Amplía las fechas o quita algún filtro.')" /></div>
        }
        @if (filtered().length > limit()) {
          <div class="mt-5 text-center"><app-button variant="tertiary" (pressed)="limit.set(limit() + 60)">{{ tr('Ver más') }}</app-button></div>
        }
        <p class="mt-4 text-center text-[12px] text-text-secondary">
          {{ tr('{0} de {1} registros{2}. La bitácora no se puede editar ni borrar.', shownCount(), filtered().length, store.truncated() ? tr(' (los más recientes; acorta el rango para ver todo)') : '') }}
        </p>
      }
    </div>
  `,
  styles: `
    .erow { transition: background-color var(--dur-fast); }
    .erow:hover { background: var(--color-surface-soft); }
    .chev { transition: transform var(--spring-snappy-dur) var(--spring-snappy); }
    .chev.is-open { transform: rotate(180deg); }
    .detail { padding: 2px 16px 16px 76px; }
    .line { display: flex; flex-wrap: wrap; gap: 2px 16px; padding: 9px 0; border-top: 1px solid var(--color-divider); font-size: 13.5px; }
    dt { width: 150px; flex-shrink: 0; color: var(--color-text-secondary); }
    dd { display: flex; min-width: 0; flex: 1 1 220px; flex-wrap: wrap; align-items: center; gap: 4px 10px; color: var(--color-primary); overflow-wrap: anywhere; }
    .was { color: var(--color-text-secondary); text-decoration: line-through; }
    .tech { margin-top: 10px; font-size: 12.5px; color: var(--color-text-secondary); }
    .tech summary { width: fit-content; cursor: pointer; border-radius: 4px; font-weight: 700; color: var(--color-text-body); }
    .tech summary:hover { color: var(--color-primary); }
    .tech p { margin-top: 8px; }
    .tech h3 { margin: 10px 0 4px; font-weight: 700; }
    .code { margin: 0; white-space: pre-wrap; word-break: break-word; border-radius: 8px; border: 1px solid var(--color-border-card); background: var(--color-surface-soft); padding: 10px 12px; font-family: var(--font-mono, ui-monospace, monospace); font-size: 11.5px; line-height: 1.55; color: var(--color-text-body); }
    @media (max-width: 639px) { .detail { padding-left: 16px; } dt { width: 100%; } }
    @media (prefers-reduced-motion: reduce) { .chev { transition: none; } }
  `,
})
export class AuditComponent {
  protected readonly tr = tr;
  protected readonly store = inject(AuditStore);
  private readonly router = inject(Router);

  readonly desde = input<string | undefined>();
  readonly hasta = input<string | undefined>();
  /** Id de la persona (actor_id). */
  readonly actor = input<string | undefined>();
  readonly entidad = input<string | undefined>();

  protected readonly today = dayKey();
  protected readonly from = computed(() => this.desde() ?? dayKey(-13));
  protected readonly to = computed(() => this.hasta() ?? this.today);
  protected readonly search = signal('');
  protected readonly open = signal<string | null>(null);
  protected readonly ini = initials;

  protected readonly actorOptions = computed(() => {
    const people = new Map<string, string>();
    for (const e of this.store.items()) if (e.actor_id) people.set(e.actor_id, e.actor);
    return [
      { value: 'all', label: tr('Todas las personas') },
      ...[...people].sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => ({ value, label })),
    ];
  });

  private readonly base = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.store
      .items()
      .filter(
        (e) =>
          (!this.actor() || e.actor_id === this.actor()) &&
          (q.length < 2 || `${e.actor} ${e.summary} ${e.action} ${e.entity_label ?? ''} ${e.property_code ?? ''}`.toLowerCase().includes(q)),
      );
  });

  protected readonly entityChips = computed(() => {
    const base = this.base();
    const kinds = [...new Set(base.map((e) => this.kindOf(e)))];
    return [
      { value: 'all', label: tr('Todo'), count: base.length },
      ...kinds
        .map((k) => ({ value: k, label: KINDS[k]?.label ?? tr('Otros'), count: base.filter((e) => this.kindOf(e) === k).length }))
        .sort((a, b) => Number(a.value === 'other') - Number(b.value === 'other') || b.count - a.count),
    ];
  });

  protected readonly filtered = computed(() => this.base().filter((e) => !this.entidad() || this.kindOf(e) === this.entidad()));

  /** Se pintan de 60 en 60: un mes activo son miles de filas. */
  protected readonly limit = linkedSignal({ source: () => [this.search(), this.actor(), this.entidad(), this.from(), this.to()], computation: () => 60 });
  protected readonly shownCount = computed(() => Math.min(this.limit(), this.filtered().length));

  protected readonly groups = computed(() => {
    const map = new Map<string, AuditRow[]>();
    for (const e of this.filtered().slice(0, this.limit())) {
      const d = new Date(e.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      map.set(key, [...(map.get(key) ?? []), e]);
    }
    return [...map].map(([day, items]) => ({ day, items }));
  });

  constructor() {
    effect(() => {
      const f = this.from();
      const t = this.to();
      untracked(() => void this.store.load(f, t));
    });
  }

  private kindOf(e: AuditRecord): string {
    return KIND_OF[e.entity] ?? 'other';
  }

  protected go(params: Record<string, string | null>): void {
    void this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected asDate(k: string): Date {
    return new Date(`${k}T12:00:00`);
  }

  protected lower(s: string): string {
    return s.charAt(0).toLowerCase() + s.slice(1);
  }

  protected exportCsv(): void {
    downloadCsv(
      `bitacora-${this.from()}-${this.to()}.csv`,
      [tr('Fecha'), tr('Persona'), tr('Rol'), tr('Acción'), tr('Detalle'), tr('Entidad'), tr('Propiedad'), 'IP', tr('Dispositivo'), tr('Antes'), tr('Después')],
      this.filtered().map((e) => [
        e.created_at, e.actor, e.actor_role, e.action, e.summary, e.entity_label, e.property_code, e.ip, e.device,
        e.before ? JSON.stringify(e.before) : null, e.after ? JSON.stringify(e.after) : null,
      ]),
    );
  }
}
