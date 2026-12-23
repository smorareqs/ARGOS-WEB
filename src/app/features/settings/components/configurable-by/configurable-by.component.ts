import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Permission } from '../../../../core/auth/permissions';
import { SessionStore } from '../../../../core/store/session.store';
import { SettingsStore } from '../../store/settings.store';

/** "Lo puede cambiar: Administrador, Supervisor": qué roles tienen el permiso. */
@Component({
  selector: 'app-configurable-by',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    @if (names()) {
      <p class="text-[13px] text-text-body">
        Lo puede cambiar: <b class="text-primary">{{ names() }}</b>
        @if (canEdit) {
          <a [routerLink]="[]" [queryParams]="{ tab: 'roles', rol: null }" queryParamsHandling="merge" class="link-action ml-2">Dárselo a otro rol</a>
        }
      </p>
    }
  `,
  styles: `:host { display: block; }`,
})
export class ConfigurableByComponent {
  private readonly store = inject(SettingsStore);

  readonly permission = input.required<Permission>();

  protected readonly canEdit = inject(SessionStore).can('roles.manage');
  protected readonly names = computed(() =>
    this.store
      .roles()
      .filter((r) => r.permissions.includes(this.permission()))
      .map((r) => r.name)
      .join(', '),
  );
}
