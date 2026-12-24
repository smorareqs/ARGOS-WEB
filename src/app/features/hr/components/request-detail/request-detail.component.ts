import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { PlanStore } from '../../store/plan.store';
import { AREA_LABEL, EmployeeRequest, LEAVE_LABEL, REQUEST_LABEL, REQUEST_STATUS } from '../../models/plan.model';
import { REJECT_REASONS } from '../requests-panel/requests-panel.component';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { BadgeComponent } from '../../../../shared/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { CheckboxComponent } from '../../../../shared/atoms/checkbox/checkbox.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { LOCALE, tr } from '../../../../core/i18n/i18n';

/**
 * Ficha de una solicitud (drawer de la pestaña Solicitudes): fechas, motivo,
 * saldo de vacaciones antes y después, quién más falta esos días y la
 * decisión. Al aprobar se pueden corregir los días contados y el goce.
 */
@Component({
  selector: 'app-request-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, AvatarComponent, BadgeComponent, ButtonComponent, CheckboxComponent, IconComponent, FormFieldComponent],
  template: `
    @let r = request();
    @let bal = store.balances()[r.employee.id];
    <div class="flex min-h-full flex-col">
      <header class="border-b border-divider px-6 pb-5 pt-7">
        <p class="text-[11px] font-bold uppercase tracking-[1.2px] text-action">{{ tr('Solicitud #{0} · {1}', r.number, type()) }}</p>
        <div class="mt-3 flex items-center gap-3">
          <app-avatar [initials]="r.employee.full_name.slice(0, 1)" [name]="r.employee.full_name" [size]="44" />
          <div class="min-w-0">
            <h2 class="font-display text-[21px] font-semibold leading-tight text-primary">{{ r.employee.full_name }}</h2>
            <p class="text-[12.5px] text-text-secondary">{{ r.employee.position }} · {{ area() }}</p>
          </div>
        </div>
        <div class="mt-3"><app-badge [tone]="status().tone">{{ status().label }}</app-badge></div>
      </header>

      <div class="flex-1 space-y-5 px-6 py-5">
        <dl class="facts">
          <dt>{{ tr('Fechas') }}</dt>
          <dd>{{ asDate(r.starts_on) | date: 'EEEE d MMMM' }}@if (r.ends_on !== r.starts_on) { {{ tr('al {0}', (asDate(r.ends_on) | date: 'EEEE d MMMM')) }} }</dd>
          @if (r.start_time) { <dt>{{ tr('Horario') }}</dt><dd>{{ tr('{0} a {1}', r.start_time, r.end_time) }}</dd> }
          @if (r.type !== 'shift_swap') { <dt>{{ tr('Cuenta') }}</dt><dd>{{ tr('{0} {1} con turno', num(r.days), r.days === 1 ? tr('día') : tr('días')) }}@if (r.with_pay !== null) { · {{ r.with_pay ? tr('con goce') : tr('sin goce') }} }</dd> }
          @if (r.peer) {
            <dt>{{ tr('Con') }}</dt>
            <dd>{{ tr('{0}: le da su turno del {1} y toma el del {2}', r.peer.full_name, (asDate(r.starts_on) | date: 'EEE d'), (asDate(r.peer_date!) | date: 'EEE d MMM')) }}@if (r.peer_responded_at) { {{ tr('· aceptó {0}', (r.peer_responded_at | date: 'd MMM, HH:mm')) }} }</dd>
          }
          <dt>{{ tr('Pedida') }}</dt><dd>{{ r.created_at | date: 'd MMM y, HH:mm' }}</dd>
        </dl>

        @if (r.note) { <blockquote class="rounded-field bg-surface px-4 py-3 text-[13px] italic text-text-body shadow-e1">“{{ r.note }}”</blockquote> }
        @if (r.file_url) { <a class="link inline-flex items-center gap-1.5 text-[13px] font-bold" [href]="r.file_url" target="_blank" rel="noopener"><app-icon name="file" [size]="15" /> {{ tr('Ver la constancia') }}</a> }

        @if (r.type === 'vacation' && bal) {
          <section class="rounded-card border border-border-card bg-surface p-4 shadow-e1">
            <div class="flex items-baseline justify-between">
              <h3 class="text-[13px] font-bold text-primary">{{ tr('Vacaciones') }}</h3>
              <span class="text-[11.5px] text-text-secondary">{{ tr('{0} {1} de servicio · {2} días por año', bal.years, bal.years === 1 ? tr('año') : tr('años'), bal.per_year) }}</span>
            </div>
            <div class="bar mt-3" role="img" [attr.aria-label]="tr('Ganados {0}, gozados {1}, pedidos {2}', bal.earned, bal.taken, bal.pending)">
              <span class="taken" [style.width.%]="pct(bal.taken, bal.earned)"></span>
              <span class="pend" [style.width.%]="pct(bal.pending, bal.earned)"></span>
            </div>
            <div class="mt-2 grid grid-cols-3 gap-2 text-[11.5px] text-text-secondary">
              <span><i class="sw taken"></i>{{ tr('Gozados') }} <b class="tabular text-primary">{{ num(bal.taken) }}</b></span>
              <span><i class="sw pend"></i>{{ tr('Pedidos') }} <b class="tabular text-primary">{{ num(bal.pending) }}</b></span>
              <span class="text-right">{{ tr('Quedan') }} <b class="tabular" [class]="bal.available < 0 ? 'text-danger' : 'text-primary'">{{ num(bal.available) }}</b></span>
            </div>
            <p class="mt-2 text-[11.5px] text-text-secondary">{{ tr('Suma {0} días más el {1}.', bal.per_year, (asDate(bal.next_on) | date: 'd MMM y')) }}</p>
          </section>
        }

        @if (others().length) {
          <section>
            <h3 class="mb-2 text-[12px] font-bold uppercase tracking-[1px] text-text-secondary">{{ tr('También fuera esos días') }}</h3>
            <ul class="space-y-1.5">
              @for (o of others(); track o.id) {
                <li class="flex items-center gap-2 text-[13px] text-text-body"><app-avatar [initials]="o.employee.full_name.slice(0, 1)" [name]="o.employee.full_name" [size]="22" /> {{ o.employee.full_name }} · {{ asDate(o.starts_on) | date: 'd MMM' }}–{{ asDate(o.ends_on) | date: 'd MMM' }}</li>
              }
            </ul>
          </section>
        }

        @if (r.decision_note || r.decided_by_name) {
          <section class="rounded-field border border-border-card bg-surface px-4 py-3 text-[12.5px] text-text-body">
            <b class="text-primary">{{ r.decided_by_name }}</b>@if (r.decided_at) { · {{ r.decided_at | date: 'd MMM, HH:mm' }} }
            @if (r.decision_note) { <p class="mt-1">“{{ r.decision_note }}”</p> }
          </section>
        }

        @if (r.can.approve) {
          <section class="space-y-3 rounded-card border border-border-card bg-surface p-4 shadow-e1">
            <h3 class="text-[13px] font-bold text-primary">{{ tr('Decidir') }}</h3>
            @if (r.type !== 'shift_swap') {
              <div class="grid grid-cols-[120px_1fr] items-end gap-3">
                <app-form-field [label]="tr('Días')" for="rq-days" [hint]="tr('En medios días')">
                  <input id="rq-days" type="number" min="0" max="90" step="0.5" class="field-native tabular" [value]="days()" (input)="days.set(+$any($event.target).value)" />
                </app-form-field>
                <label class="flex h-[42px] items-center gap-2 text-[13px] text-text-body"><app-checkbox [(checked)]="withPay" /> {{ tr('Con goce de salario') }}</label>
              </div>
            }
            <app-form-field [label]="tr('Nota para el colaborador')" for="rq-note" [optional]="true">
              <textarea id="rq-note" rows="2" class="field-native" maxlength="1000" [value]="note()" (input)="note.set($any($event.target).value)"></textarea>
            </app-form-field>
          </section>
        }
      </div>

      @if (r.can.approve || r.can.cancel) {
        <footer class="sticky bottom-0 flex justify-end gap-2 border-t border-divider bg-surface-soft/95 px-6 py-4 backdrop-blur">
          @if (r.can.cancel && !r.can.approve) { <app-button variant="ghost" [disabled]="busy()" (pressed)="cancel()">{{ tr('Cancelar solicitud') }}</app-button> }
          @if (r.can.approve) {
            <app-button variant="ghost" [disabled]="busy()" (pressed)="reject()">{{ tr('Rechazar') }}</app-button>
            <app-button variant="primary" [loading]="busy()" (pressed)="approve()"><app-icon name="check" [size]="16" /> {{ tr('Aprobar') }}</app-button>
          }
        </footer>
      }
    </div>
  `,
  styles: `
    .facts { display: grid; grid-template-columns: 76px 1fr; gap: 8px 12px; font-size: 13px; }
    .facts dt { color: var(--color-text-secondary); }
    .facts dd { color: var(--color-text-primary); font-weight: 600; }
    .facts dd::first-letter { text-transform: uppercase; }
    .bar { display: flex; height: 10px; border-radius: 999px; overflow: hidden; background: var(--color-track); }
    .taken { background: var(--color-primary); }
    .pend { background: var(--color-secondary); }
    .sw { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 5px; }
    .link { color: var(--color-action); }
  `,
})
export class RequestDetailComponent {
  protected readonly tr = tr;
  protected readonly store = inject(PlanStore);
  private readonly confirm = inject(ConfirmService);
  readonly request = input.required<EmployeeRequest>();
  readonly done = output<void>();

  protected readonly days = signal(0);
  protected readonly withPay = signal(true);
  protected readonly note = signal('');
  protected readonly busy = computed(() => this.store.busy() === this.request().id);
  protected readonly type = computed(() => {
    const r = this.request();
    return r.type === 'leave' && r.leave_reason ? tr('Permiso · {0}', LEAVE_LABEL[r.leave_reason]) : REQUEST_LABEL[r.type];
  });
  protected readonly status = computed(() => REQUEST_STATUS[this.request().status]);
  protected readonly area = computed(() => AREA_LABEL[this.request().employee.area]);
  protected readonly others = computed(() => this.store.othersOut(this.request()));

  constructor() {
    effect(() => {
      const r = this.request();
      untracked(() => {
        this.days.set(r.days);
        this.withPay.set(r.with_pay ?? true);
        this.note.set('');
        if (r.type === 'vacation') void this.store.balance(r.employee.id);
      });
    });
  }

  protected asDate(k: string): Date {
    return new Date(`${k}T12:00:00`);
  }
  protected num(n: number): string {
    return n.toLocaleString(LOCALE, { maximumFractionDigits: 1 });
  }
  protected pct(n: number, of: number): number {
    return of > 0 ? Math.min(100, Math.max(0, (n / of) * 100)) : 0;
  }

  protected async approve(): Promise<void> {
    const r = this.request();
    const body = r.type === 'shift_swap' ? { note: this.note() || undefined } : { days: this.days(), with_pay: this.withPay(), note: this.note() || undefined };
    if (await this.store.approve(r, body)) this.done.emit();
  }
  protected async reject(): Promise<void> {
    const r = this.request();
    const note = await this.confirm.askReason({
      title: tr('Rechazar la solicitud de {0}', r.employee.full_name.split(' ')[0]),
      message: tr('Verá el motivo en la app junto a su solicitud.'),
      confirmLabel: tr('Rechazar'),
      tone: 'danger',
      reasons: REJECT_REASONS,
    });
    if (note && (await this.store.reject(r, note))) this.done.emit();
  }
  protected async cancel(): Promise<void> {
    const ok = await this.confirm.ask({ title: tr('Cancelar la solicitud'), message: tr('Le avisamos al colaborador. Si ya estaba aprobada, sus días vuelven a su saldo.'), confirmLabel: tr('Cancelar solicitud'), tone: 'danger' });
    if (ok && (await this.store.cancel(this.request()))) this.done.emit();
  }
}
