import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { ApiError } from '../../../../core/http/api-error';
import { SessionStore } from '../../../../core/store/session.store';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { PickTileComponent } from '../../../../shared/molecules/pick-tile/pick-tile.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { isGrantable } from '../../models/permission-labels';
import { roleInk, sortRoles } from '../../models/role-look';
import { RoleDef } from '../../services/settings-api.service';
import { SettingsStore } from '../../store/settings.store';
import { tr } from '../../../../core/i18n/i18n';

/**
 * Panel para crear un rol (partiendo de otro) o cambiarle el nombre a uno. Los
 * permisos no van aquí: se prenden y se apagan en el tablero del rol.
 */
@Component({
  selector: 'app-role-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InputComponent, FormFieldComponent, FormSheetComponent, PickTileComponent, DrawerComponent],
  template: `
    <app-drawer [(open)]="open" [label]="title()" [width]="460">
      @if (open()) {
        <app-form-sheet
          [eyebrow]="tr('Roles y permisos')"
          [title]="title()"
          [subtitle]="rename() ? null : tr('Empieza con los permisos de otro y luego ajusta los que quieras.')"
          ink="people"
          [submitLabel]="rename() ? tr('Guardar') : tr('Crear rol')"
          [saving]="saving()"
          [error]="error()"
          (submitted)="submit()"
          (cancel)="open.set(false)"
        >
          <app-form-field [label]="tr('Nombre')" for="rf-name" [required]="true" [error]="fields()['name'] ?? (tried() && name().trim().length < 2 ? tr('Escribe un nombre de al menos 2 letras.') : null)">
            <app-input inputId="rf-name" [maxlength]="128" [placeholder]="tr('Ej. Supervisor de noche')" [(value)]="name" />
          </app-form-field>
          <app-form-field [label]="tr('Descripción')" for="rf-desc" [optional]="true">
            <app-input inputId="rf-desc" [placeholder]="tr('Para qué sirve, en una línea')" [(value)]="about" />
          </app-form-field>
          @if (!rename()) {
            <app-form-field [label]="tr('Empezar con los permisos de')" [error]="fields()['permissions'] ?? (tried() && !base() ? tr('Elige un rol de partida.') : null)">
              <div class="grid gap-2.5 sm:grid-cols-2" role="radiogroup" [attr.aria-label]="tr('Rol de partida')">
                @for (r of roles(); track r.id) {
                  <app-pick-tile row radio group="rf-base" [ink]="inkOf(r)" [label]="r.name" [checked]="base() === r.key" (picked)="start(r)" />
                }
              </div>
            </app-form-field>
            @if (trimmed()) { <p class="text-[13px] text-text-body">{{ tr('Se copian solo los permisos que tú también tienes.') }}</p> }
          }
        </app-form-sheet>
      }
    </app-drawer>
  `,
})
export class RoleFormComponent {
  protected readonly tr = tr;
  private readonly store = inject(SettingsStore);
  private readonly session = inject(SessionStore);

  readonly open = model(false);
  /** Rol al que se le cambia el nombre; sin él, se crea uno. */
  readonly rename = input<RoleDef | null>(null);
  /** Rol del que se parte al crear, si ya se eligió. */
  readonly from = input<RoleDef | null>(null);
  readonly created = output<RoleDef>();

  protected readonly name = signal('');
  protected readonly about = signal('');
  protected readonly base = signal('');
  protected readonly tried = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly fields = signal<Readonly<Partial<Record<string, string>>>>({});

  protected readonly inkOf = roleInk;
  protected readonly title = computed(() => (this.rename() ? tr('Cambiar nombre') : tr('Nuevo rol')));
  protected readonly roles = computed(() => sortRoles(this.store.roles()));
  protected readonly saving = computed(() => ['role', 'create-role'].includes(this.store.busy() ?? ''));
  private readonly baseRole = computed(() => this.store.roles().find((r) => r.key === this.base()));
  protected readonly trimmed = computed(() => !!this.baseRole()?.permissions.some((p) => !isGrantable(this.session, p)));

  constructor() {
    effect(() => {
      if (!this.open()) return;
      untracked(() => {
        const r = this.rename();
        this.name.set(r?.name ?? '');
        this.about.set(r?.description ?? '');
        this.base.set(this.from()?.key ?? '');
        this.tried.set(false);
        this.fail(null);
      });
    });
  }

  protected start(r: RoleDef): void {
    this.base.set(r.key);
  }

  protected async submit(): Promise<void> {
    this.tried.set(true);
    const name = this.name().trim();
    if (name.length < 2) return;
    const role = this.rename();
    if (role) {
      const err = await this.store.renameRole(role, { name, description: this.about().trim() });
      if (err) this.fail(err);
      else this.open.set(false);
      return;
    }
    const base = this.baseRole();
    if (!base) return;
    const res = await this.store.createRole({
      name,
      description: this.about().trim() || null,
      permissions: base.permissions.filter((p) => isGrantable(this.session, p)),
      scoped: base.scoped,
    });
    if (res instanceof ApiError) return this.fail(res);
    this.open.set(false);
    this.created.emit(res);
  }

  /** El error va en su campo; si no es de ninguno, arriba de los botones. */
  private fail(err: ApiError | null): void {
    const fields = Object.fromEntries(['name', 'permissions'].map((f) => [f, err?.field(f)]).filter(([, m]) => m)) as Record<string, string>;
    this.fields.set(fields);
    this.error.set(err && !Object.keys(fields).length ? err.detail : null);
  }
}
