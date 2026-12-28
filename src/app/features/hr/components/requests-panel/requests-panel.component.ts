import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { PlanStore } from '../../store/plan.store';
import { EmployeeRequest, LEAVE_LABEL, REQUEST_LABEL, REQUEST_STATUS } from '../../models/plan.model';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent, IconName } from '../../../../shared/atoms/icon/icon.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { FilterChipsComponent } from '../../../../shared/molecules/filter-chips/filter-chips.component';
import { plural } from '../../../../shared/utils/plural';
import { LOCALE, tr } from '../../../../core/i18n/i18n';

const TYPE_ICON: Record<EmployeeRequest['type'], IconName> = { vacation: 'sun', leave: 'clock', shift_swap: 'swap' };

/** Motivos sugeridos al rechazar (el colaborador los ve en la app). */
export const REJECT_REASONS = [tr('Se cruza con la temporada alta'), tr('Ya hay otra persona fuera esos días'), tr('Falta la constancia'), tr('Cambia la fecha, por favor')];

/**
 * Bandeja de solicitudes (pestaña Solicitudes de RRHH, fase07.md §5): las que
 * esperan decisión primero, con el saldo de vacaciones y quién más falta esos
 * días a la vista, y aprobar o rechazar sin abrir la ficha.
 */
@Component({
  selector: 'app-requests-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, AvatarComponent, BadgeComponent, ButtonComponent, IconComponent, EmptyStateComponent, FilterChipsComponent],
  template: `
    @if (!store.requests()) {
      <div class="space-y-3">@for (i of [0, 1, 2]; track i) { <div class="skeleton h-[118px] w-full !rounded-card"></div> }</div>
    } @else {
      <app-filter-chips class="mb-4 block" [options]="chips()" [(value)]="filter" [ariaLabel]="tr('Filtrar solicitudes')" />
      <div class="space-y-3">
        @for (r of shown(); track r.id; let i = $index) {
          @let out = store.othersOut(r);
          @let bal = store.balances()[r.employee.id];
          <article animate.leave="row-out" class="req reveal group flex cursor-pointer flex-wrap gap-x-4 gap-y-3 rounded-card sm:flex-nowrap border border-border-card bg-surface p-4 shadow-e1 sm:p-5" [style.--i]="i" (click)="opened.emit(r.id)">
            <div class="cal shrink-0" [class.is-swap]="r.type === 'shift_swap'" aria-hidden="true">
              <span class="m">{{ asDate(r.starts_on) | date: 'MMM' }}</span>
              <span class="d tabular">{{ asDate(r.starts_on) | date: 'd' }}</span>
              @if (r.ends_on !== r.starts_on) { <span class="to tabular">→ {{ asDate(r.ends_on) | date: 'd MMM' }}</span> }
            </div>
            <div class="min-w-0 flex-1 basis-[calc(100%-80px)] sm:basis-0">
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
                <app-avatar [initials]="r.employee.full_name.slice(0, 1)" [name]="r.employee.full_name" [size]="24" />
                <span class="text-[14px] font-bold text-primary">{{ r.employee.full_name }}</span>
                <span class="text-[12px] text-text-secondary">{{ r.employee.position }}</span>
              </div>
              <p class="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-text-body">
                <app-icon [name]="icon(r)" [size]="15" class="text-secondary" />
                <b class="text-primary">{{ label(r) }}</b>
                <span>· {{ detail(r) }}</span>
              </p>
              @if (r.note) { <p class="mt-1 line-clamp-2 text-[12.5px] italic text-text-secondary">“{{ r.note }}”</p> }
              <div class="mt-2 flex flex-wrap gap-2 text-[11.5px]">
                @if (r.type === 'vacation' && bal && r.status === 'pending') {
                  @let after = bal.available;
                  <span class="hint" [class.is-bad]="after < 0">
                    <app-icon name="wallet" [size]="12" /> {{ tr('Tiene {0} días · si apruebas, le quedan {1}', num(after + r.days), num(after)) }}
                  </span>
                }
                @if (out.length && r.status === 'pending') {
                  <span class="hint is-warn"><app-icon name="employees" [size]="12" /> {{ tr('También fuera: {0}', names(out)) }}</span>
                }
                @if (r.file_url) { <span class="hint"><app-icon name="file" [size]="12" /> {{ tr('Con constancia') }}</span> }
              </div>
            </div>
            <div class="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto sm:flex-col sm:items-end sm:justify-between" (click)="$event.stopPropagation()">
              @if (r.can.approve) {
                <div class="flex gap-2">
                  <app-button variant="ghost" size="sm" [disabled]="store.busy() === r.id" (pressed)="reject(r)">{{ tr('Rechazar') }}</app-button>
                  <app-button variant="secondary" size="sm" [loading]="store.busy() === r.id" (pressed)="approve(r)"><app-icon name="check" [size]="15" /> {{ tr('Aprobar') }}</app-button>
                </div>
              } @else {
                <app-badge [tone]="status(r).tone">{{ status(r).label }}</app-badge>
                @if (r.decided_by_name && r.decided_at) { <span class="text-right text-[11px] text-text-secondary">{{ r.decided_by_name }}<br />{{ r.decided_at | date: 'd MMM, HH:mm' }}</span> }
              }
            </div>
          </article>
        } @empty {
          <div class="rounded-card border border-border-card bg-surface">
            <app-empty-state kind="done" [title]="filter() === 'pending' ? tr('Nada por decidir') : tr('Sin solicitudes')" [message]="tr('Las vacaciones, los permisos y los cambios de turno que pida tu equipo desde la app llegan aquí. Les avisamos en cuanto decides.')" />
          </div>
        }
      </div>
    }
  `,
  styles: `
    .req { transition: border-color 160ms, box-shadow 160ms, transform 160ms; }
    .req:hover { border-color: var(--color-border-field); box-shadow: var(--shadow-e2); transform: translateY(-1px); }
    .cal { width: 64px; display: flex; flex-direction: column; align-items: center; padding: 6px 4px 7px; border-radius: 12px; background: var(--color-surface-soft); border: 1px solid var(--color-border-card); }
    .cal .m { font-size: 10.5px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: var(--color-action); }
    .cal .d { font-family: var(--font-display); font-size: 26px; line-height: 1.05; font-weight: 600; color: var(--color-primary); }
    .cal .to { font-size: 10px; color: var(--color-text-secondary); white-space: nowrap; }
    .cal.is-swap { background: var(--color-teal-washed); }
    .hint { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 10px; background: var(--color-surface-soft); color: var(--color-text-body); border: 1px solid var(--color-border-card); }
    .hint.is-warn { background: var(--color-warning-soft); border-color: transparent; color: var(--color-warning-text); }
    .hint.is-bad { background: var(--color-danger-soft); border-color: transparent; color: var(--color-danger); font-weight: 700; }
  `,
})
export class RequestsPanelComponent {
  protected readonly tr = tr;
  protected readonly store = inject(PlanStore);
  private readonly confirm = inject(ConfirmService);
  readonly opened = output<string>();

  protected readonly filter = signal('pending');
  protected readonly chips = computed(() => {
    const list = this.store.requests() ?? [];
    const n = (s: string) => list.filter((r) => r.status === s).length;
    return [
      { value: 'pending', label: tr('Por decidir'), count: n('pending'), dot: 'var(--color-warning)' },
      { value: 'awaiting_peer', label: tr('Esperan al compañero'), count: n('awaiting_peer') },
      { value: 'approved', label: tr('Aprobadas'), count: n('approved') },
      { value: 'all', label: tr('Todas'), count: list.length },
    ];
  });
  protected readonly shown = computed(() => {
    const list = this.store.requests() ?? [];
    const f = this.filter();
    return f === 'all' ? list : list.filter((r) => r.status === f);
  });

  constructor() {
    // El saldo de vacaciones de quien pide, para decidir sin abrir la ficha.
    queueMicrotask(() => this.loadBalances());
  }

  private async loadBalances(): Promise<void> {
    if (!this.store.requests()) await this.store.loadRequests();
    const ids = new Set((this.store.requests() ?? []).filter((r) => r.type === 'vacation' && r.status === 'pending').map((r) => r.employee.id));
    for (const id of ids) void this.store.balance(id);
  }

  protected asDate(k: string): Date {
    return new Date(`${k}T12:00:00`);
  }
  protected icon(r: EmployeeRequest): IconName {
    return TYPE_ICON[r.type];
  }
  protected label(r: EmployeeRequest): string {
    return r.type === 'leave' && r.leave_reason ? `${REQUEST_LABEL.leave} · ${LEAVE_LABEL[r.leave_reason]}` : REQUEST_LABEL[r.type];
  }
  protected status(r: EmployeeRequest) {
    return REQUEST_STATUS[r.status];
  }
  protected num(n: number): string {
    return n.toLocaleString(LOCALE, { maximumFractionDigits: 1 });
  }
  protected names(list: readonly EmployeeRequest[]): string {
    return list.map((o) => o.employee.full_name.split(' ')[0]).join(', ');
  }
  protected detail(r: EmployeeRequest): string {
    if (r.type === 'shift_swap') {
      const peer = r.peer?.full_name.split(' ')[0] ?? tr('un compañero');
      return r.peer_date && r.peer_date !== r.starts_on ? tr('con {0}, cambia su día por el {1}', peer, this.short(r.peer_date)) : tr('con {0}, el mismo día', peer);
    }
    if (r.start_time && r.end_time) return `${r.start_time}–${r.end_time} (${r.days === 0.5 ? tr('medio día') : tr('un día')})`;
    return plural(r.days, 'día con turno', 'días con turno') + (r.with_pay === false ? tr(' · sin goce') : '');
  }
  private short(k: string): string {
    return this.asDate(k).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
  }

  protected async approve(r: EmployeeRequest): Promise<void> {
    await this.store.approve(r, {});
  }
  protected async reject(r: EmployeeRequest): Promise<void> {
    const note = await this.confirm.askReason({
      title: tr('Rechazar la solicitud de {0}', r.employee.full_name.split(' ')[0]),
      message: tr('Verá el motivo en la app junto a su solicitud.'),
      confirmLabel: tr('Rechazar'),
      tone: 'danger',
      reasons: REJECT_REASONS,
    });
    if (note) await this.store.reject(r, note);
  }
}
