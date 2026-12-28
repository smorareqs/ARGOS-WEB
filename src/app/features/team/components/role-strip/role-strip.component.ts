import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { InkFilterComponent, InkFilterOption } from '../../../../shared/molecules/ink-filter/ink-filter.component';
import { RoleKey } from '../../../../core/auth/permissions';
import { roleInk } from '../../../settings/models/role-look';
import { Role } from '../../models/team.model';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Quién hace qué, como filtro. Solo salen los roles con gente; con uno solo no
 * hay nada que filtrar y no sale.
 */
@Component({
  selector: 'app-role-strip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InkFilterComponent],
  template: `
    @if (options().length > 1) {
      <app-ink-filter [options]="options()" [value]="value() === 'all' ? null : value()" (valueChange)="value.set($event ?? 'all')" [ariaLabel]="tr('Filtrar por rol')" />
    }
  `,
  styles: `:host { display: block; }`,
})
export class RoleStripComponent {
  protected readonly tr = tr;
  readonly roles = input.required<readonly Role[]>();
  readonly counts = input.required<Partial<Record<RoleKey, number>>>();
  readonly value = model<string>('all');

  protected readonly options = computed<InkFilterOption[]>(() =>
    this.roles()
      .map((r) => ({ value: r.key, label: r.name, ink: roleInk(r), count: this.counts()[r.key] ?? 0 }))
      .filter((r) => r.count || r.value === this.value()),
  );
}
