import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { MaintenanceStore } from '../../store/maintenance.store';
import { Ticket, URGENCY_META, placeOf } from '../../models/maintenance.model';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { SelectComponent } from '../../../../shared/atoms/select/select.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { dayKey } from '../../../../shared/utils/time';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Programar una incidencia (cronograma, fase07.md §4.2): el día en que va
 * alguien y, de una vez, quién va (persona del equipo o proveedor).
 */
@Component({
  selector: 'app-schedule-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent, IconComponent, SelectComponent, FormFieldComponent, FormSheetComponent],
  template: `
    @let t = ticket();
    <app-form-sheet [eyebrow]="tr('Cronograma')" [title]="'#' + t.number + ' · ' + t.title" [subtitle]="subtitle()" spot="maintenance"
      [submitLabel]="t.scheduled_for ? tr('Guardar') : tr('Programar')" [saving]="store.busy() === t.id" [error]="error()" (submitted)="save()" (cancel)="closed.emit()">
      <app-form-field [label]="tr('Día')" for="sc-date" [required]="true" [error]="fieldError('body.date')">
        <input id="sc-date" type="date" class="field-native" [min]="today" [value]="date()" (input)="date.set($any($event.target).value)" />
      </app-form-field>
      <div class="-mt-2 flex flex-wrap gap-1.5">
        @for (q of quick; track q.label) {
          <button type="button" class="quick" [attr.aria-pressed]="date() === q.key" (click)="date.set(q.key)">{{ q.label }}</button>
        }
      </div>

      <app-form-field [label]="tr('Quién va')" for="sc-who" [optional]="true" [error]="fieldError('body.assignee_id')">
        <app-select selectId="sc-who" [compact]="true" [options]="people()" [(value)]="person" [ariaLabel]="tr('Quién va')" />
      </app-form-field>
      <app-form-field [label]="tr('Proveedor')" for="sc-vendor" [optional]="true" [hint]="tr('Si va un proveedor, la persona del equipo lo acompaña o lo recibe.')" [error]="fieldError('body.vendor_id')">
        <app-select selectId="sc-vendor" [compact]="true" [options]="vendors()" [(value)]="vendor" [ariaLabel]="tr('Proveedor')" />
      </app-form-field>
      <app-form-field [label]="tr('Nota')" for="sc-note" [optional]="true" [hint]="tr('Le llega con el aviso.')">
        <textarea id="sc-note" rows="2" maxlength="500" class="field-native" [placeholder]="tr('Llevar escalera; el huésped sale a las 11.')" [value]="note()" (input)="note.set($any($event.target).value)"></textarea>
      </app-form-field>

      @if (t.scheduled_for) {
        <app-button variant="ghost" size="sm" [disabled]="store.busy() === t.id" (pressed)="unschedule()"><app-icon name="undo" [size]="15" /> {{ tr('Quitar del cronograma') }}</app-button>
      }
    </app-form-sheet>
  `,
  styles: `
    .quick { padding: 5px 11px; border-radius: 999px; font-size: 12px; font-weight: 600; color: var(--color-primary); background: var(--color-surface); border: 1px solid var(--color-border-field); }
    .quick:hover { border-color: var(--color-secondary); }
    .quick[aria-pressed='true'] { color: #fff; background: var(--color-primary); border-color: var(--color-primary); }
  `,
})
export class ScheduleFormComponent {
  protected readonly tr = tr;
  protected readonly store = inject(MaintenanceStore);
  readonly ticket = input.required<Ticket>();
  /** Día sugerido (al soltarla en el cronograma); null = mañana o el que ya tenga. */
  readonly initialDate = input<string | null>(null);
  readonly closed = output<void>();

  protected readonly today = dayKey();
  protected readonly quick = [
    { label: tr('Hoy'), key: dayKey() },
    { label: tr('Mañana'), key: dayKey(1) },
    { label: tr('Pasado mañana'), key: dayKey(2) },
    { label: tr('En una semana'), key: dayKey(7) },
  ];
  protected readonly date = signal(dayKey(1));
  protected readonly person = signal('');
  protected readonly vendor = signal('');
  protected readonly note = signal('');

  protected readonly subtitle = computed(() => {
    const t = this.ticket();
    return `${URGENCY_META[t.urgency].label} · ${placeOf(t)}${t.asset_name ? ' · ' + t.asset_name : ''}`;
  });
  protected readonly people = computed(() => [
    { value: '', label: tr('Nadie todavía') },
    ...this.store.assignables().map((a) => ({ value: a.user_id, label: `${a.full_name} · ${a.open_tickets === 1 ? tr('1 abierta') : tr('{0} abiertas', a.open_tickets)}` })),
  ]);
  protected readonly vendors = computed(() => [{ value: '', label: tr('Sin proveedor') }, ...this.store.activeVendors().map((v) => ({ value: v.id, label: v.name }))]);
  protected readonly error = computed(() => {
    const e = this.store.saveError();
    return e?.rest('date', 'assignee_id', 'vendor_id') ?? null;
  });

  constructor() {
    effect(() => {
      const t = this.ticket();
      const d = this.initialDate();
      untracked(() => {
        this.store.clearSaveError();
        this.date.set(d ?? t.scheduled_for ?? dayKey(1));
        this.person.set(t.assigned_to ?? '');
        this.vendor.set(t.vendor_id ?? '');
        this.note.set('');
      });
    });
  }

  protected fieldError(loc: string): string | null {
    return this.store.saveError()?.errors.find((e) => e.location === loc)?.message ?? null;
  }

  protected async save(): Promise<void> {
    if (!this.date()) return;
    const ok = await this.store.scheduleTicket(this.ticket().id, {
      date: this.date(),
      ...(this.person() ? { assignee_id: this.person() } : {}),
      ...(this.vendor() ? { vendor_id: this.vendor() } : {}),
      ...(this.note().trim() ? { note: this.note().trim() } : {}),
    });
    if (ok) this.closed.emit();
  }

  protected async unschedule(): Promise<void> {
    if (await this.store.scheduleTicket(this.ticket().id, { date: null })) this.closed.emit();
  }
}
