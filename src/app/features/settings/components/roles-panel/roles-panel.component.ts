import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Permission, RoleKey } from '../../../../core/auth/permissions';
import { ApiError } from '../../../../core/http/api-error';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { SessionStore } from '../../../../core/store/session.store';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { CheckboxComponent } from '../../../../shared/atoms/checkbox/checkbox.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { SelectComponent, SelectOption } from '../../../../shared/atoms/select/select.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { plural } from '../../../../shared/utils/plural';
import { PERMISSION_GROUPS, PermissionGroup, roleSummary } from '../../models/permission-labels';
import { ROLE_TEMPLATES } from '../../models/role-templates';
import { RoleDef } from '../../services/settings-api.service';
import { SettingsStore } from '../../store/settings.store';

/** Para qué es cada rol del sistema, en una línea. El orden es el de la lista. */
const ABOUT: Partial<Record<RoleKey, string>> = {
  admin: 'Maneja la empresa completa: la operación, el equipo y la configuración.',
  supervisor: 'Dirige la operación del día. No cambia la configuración ni ve la nómina.',
  housekeeper: 'Organiza las limpiezas, valida el trabajo y arma los turnos de su área.',
  maintenance_lead: 'Recibe las incidencias, las asigna y cuida los equipos.',
  cleaner: 'Hace desde la app las limpiezas que le asignan.',
  maintenance: 'Resuelve desde la app las incidencias que le asignan.',
  security: 'Ve quién entra y quién sale, y atiende los avisos de salida.',
  owner: 'Consulta sus propiedades, sus reservas y sus números.',
};

/**
 * Roles y permisos (W-O3). Un rol se lee como lo que puede hacer, módulo por
 * módulo, y al final a qué no entra. Las casillas solo aparecen al editar. De
 * los roles del sistema se ajustan los permisos (y se pueden restablecer), no el
 * nombre ni el alcance; Administrador siempre tiene todo.
 * Nadie puede dar un permiso que no tiene.
 */
@Component({
  selector: 'app-roles-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ButtonComponent,
    CheckboxComponent,
    IconComponent,
    InputComponent,
    SelectComponent,
    EmptyStateComponent,
    FormFieldComponent,
    FormSheetComponent,
    DrawerComponent,
  ],
  template: `
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10">
      <div class="lg:hidden">
        <app-select [options]="roleOptions()" [value]="roleKey()" (valueChange)="pick($event)" ariaLabel="Rol" />
      </div>
      <nav class="hidden lg:block" aria-label="Roles">
        @for (r of systemRoles(); track r.id) {
          <button type="button" class="role" [class.is-on]="r.key === roleKey()" [attr.aria-current]="r.key === roleKey() || null" (click)="pick(r.key)">
            <span class="min-w-0 flex-1 truncate">{{ r.name }}</span><span class="n tabular" [attr.aria-label]="people(r.members)">{{ r.members || '' }}</span>
          </button>
        }
        <h3 class="mb-1 mt-6 px-3 text-[13px] text-text-body">De tu empresa</h3>
        @for (r of customRoles(); track r.id) {
          <button type="button" class="role" [class.is-on]="r.key === roleKey()" [attr.aria-current]="r.key === roleKey() || null" (click)="pick(r.key)">
            <span class="min-w-0 flex-1 truncate">{{ r.name }}</span><span class="n tabular" [attr.aria-label]="people(r.members)">{{ r.members || '' }}</span>
          </button>
        }
        @if (canEdit()) {
          <button type="button" class="role !text-action" (click)="openNew(null)"><app-icon name="plus" [size]="15" /> Nuevo rol</button>
        } @else if (!customRoles().length) {
          <p class="px-3 text-[13px] text-text-secondary">Ninguno todavía.</p>
        }
      </nav>

      @if (role(); as r) {
        <section class="card surface-lead self-start" [attr.aria-label]="r.name">
          <header class="flex flex-wrap items-start gap-x-6 gap-y-4">
            <div class="min-w-0 flex-1 basis-[300px]">
              @if (editing() && !r.is_system) {
                <app-form-field class="max-w-[420px]" label="Nombre" for="rp-name"><app-input inputId="rp-name" [compact]="true" [maxlength]="128" [(value)]="dName" /></app-form-field>
                <div class="mt-4"><app-checkbox [(checked)]="dScoped">Solo ve sus propiedades asignadas o propias</app-checkbox></div>
              } @else {
                <h2 class="font-display text-[24px] font-semibold leading-tight tracking-display text-primary">{{ r.name }}</h2>
                <p class="mt-1.5 max-w-[60ch] text-[14px] leading-relaxed text-text-body">
                  {{ about(r) }}@if (r.scoped) { Solo ve sus propiedades asignadas o propias.}@if (r.customized) {&ngsp;<b class="text-primary">Permisos ajustados por tu empresa.</b>}
                </p>
                @if (r.members) {
                  <a routerLink="/colaboradores" [queryParams]="{ rol: r.key }" class="link-action mt-2 inline-block">{{ r.members === 1 ? 'Ver a la persona' : 'Ver a las ' + r.members + ' personas' }} con este rol</a>
                }
              }
            </div>
            @if (canEdit() && !editing()) {
              <div class="flex flex-wrap gap-2">
                @if (r.editable) {
                  <app-button variant="tertiary" size="sm" (pressed)="edit()">{{ r.is_system ? 'Ajustar permisos' : 'Editar rol' }}</app-button>
                }
                @if (r.is_system) {
                  @if (r.customized) {
                    <app-button variant="ghost" size="sm" [loading]="store.busy() === 'role'" (pressed)="resetRole(r)">Volver a los de ARGOS</app-button>
                  }
                  <app-button variant="ghost" size="sm" (pressed)="openNew(r)"><app-icon name="copy" [size]="15" /> Duplicar</app-button>
                } @else {
                  @if (!r.members) {
                    <app-button variant="ghost" size="sm" [loading]="store.busy() === 'delete-role'" (pressed)="deleteRole(r)">Borrar</app-button>
                  }
                }
              </div>
            }
          </header>

          @if (editing()) {
            <div class="mt-6">
              @for (g of groups; track g.module) {
                <fieldset class="group-row">
                  <legend class="sr-only">{{ g.module }}</legend>
                  <div class="mb-3 flex items-baseline justify-between gap-4 md:mb-0 md:block">
                    <span class="text-[14px] font-bold text-primary" aria-hidden="true">{{ g.module }}</span>
                    <button type="button" class="link-action md:mt-1 md:block" [attr.aria-label]="(allOn(g) ? 'Quitar todo en ' : 'Marcar todo en ') + g.module" (click)="toggleGroup(g)">{{ allOn(g) ? 'Quitar todo' : 'Marcar todo' }}</button>
                  </div>
                  <div class="grid grid-cols-1 content-start gap-x-6 gap-y-3 sm:grid-cols-2">
                    @for (p of g.items; track p.key) {
                      @let blocked = !grantable(p.key);
                      <span class="flex items-center gap-1.5" [attr.title]="blocked ? 'No puedes dar un permiso que tú no tienes.' : null">
                        <app-checkbox [checked]="draft().has(p.key)" [disabled]="blocked" (checkedChange)="toggle(p.key, $event)">{{ p.label }}</app-checkbox>
                        @if (blocked) { <app-icon name="lock" [size]="12" class="shrink-0 text-text-muted" /> }
                      </span>
                    }
                  </div>
                </fieldset>
              }
            </div>
            <footer class="save">
              <span class="mr-auto text-[13px] text-text-body" role="status">{{ !draft().size ? 'Marca al menos un permiso.' : changes() ? plural(changes(), 'cambio', 'cambios') + ' sin guardar' : 'Sin cambios' }}</span>
              <app-button variant="ghost" size="sm" (pressed)="editing.set(false)">Cancelar</app-button>
              <app-button size="sm" [disabled]="!changes() || !draft().size || dName().trim().length < 2" [loading]="store.busy() === 'role'" (pressed)="saveRole(r)">Guardar</app-button>
            </footer>
          } @else {
            @let s = summary();
            <dl class="mt-5">
              @if (s.full && !detail()) {
                <div class="group-row"><dt class="text-[14px] font-bold text-primary">Acceso completo</dt><dd class="text-[14px] leading-relaxed text-text-body">{{ s.full }}</dd></div>
              }
              @for (row of s.can; track row.module) {
                <div class="group-row"><dt class="text-[14px] font-bold text-primary">{{ row.module }}</dt><dd class="text-[14px] leading-relaxed text-text-body">{{ row.text }}</dd></div>
              }
              @if (s.cannot) {
                <div class="group-row"><dt class="text-[14px] text-text-secondary">Sin acceso</dt><dd class="text-[14px] leading-relaxed text-text-secondary">{{ s.cannot }}</dd></div>
              }
            </dl>
            @if (s.full) {
              <button type="button" class="link-action mt-3" (click)="detail.set(!detail())">{{ detail() ? 'Ver resumen' : 'Ver cada permiso' }}</button>
            }
          }
        </section>
      } @else {
        <app-empty-state kind="search" title="Ese rol ya no existe" message="Elige otro de la lista." />
      }
    </div>

    <app-drawer [open]="newOpen()" (openChange)="!$event && newOpen.set(false)" label="Nuevo rol" [width]="460">
      @if (newOpen()) {
        <app-form-sheet
          eyebrow="Roles y permisos"
          title="Nuevo rol"
          subtitle="Empieza con un puesto común o con los permisos de otro rol, y luego ajusta los que quieras."
          spot="roles"
          submitLabel="Crear rol"
          [saving]="store.busy() === 'create-role'"
          [error]="newError()"
          (submitted)="createRole()"
          (cancel)="newOpen.set(false)"
        >
          <app-form-field label="Nombre" for="nr-name" [required]="true" [error]="newFields()['name'] ?? (newTried() && nName().trim().length < 2 ? 'Escribe un nombre de al menos 2 letras.' : null)">
            <app-input inputId="nr-name" placeholder="Ej. Encargado de parqueos" [(value)]="nName" />
          </app-form-field>
          <app-form-field label="Descripción" for="nr-desc" [optional]="true">
            <app-input inputId="nr-desc" placeholder="Para qué sirve, en una línea" [(value)]="nDesc" />
          </app-form-field>
          <app-form-field label="Empezar con los permisos de" [error]="newFields()['permissions'] ?? (newTried() && !nBase() ? 'Elige un rol de partida.' : null)">
            <app-select [options]="baseOptions()" [(value)]="nBase" placeholder="Elige un puesto o un rol" ariaLabel="Rol de partida" />
          </app-form-field>
          <app-checkbox [(checked)]="nScoped">Solo ve sus propiedades asignadas o propias</app-checkbox>
          <p class="text-[12.5px] text-text-secondary">Solo se copian los permisos que tú también tienes.</p>
        </app-form-sheet>
      }
    </app-drawer>
  `,
  styles: `
    :host { display: block; max-width: 1440px; }
    .role { display: flex; width: 100%; height: 40px; align-items: center; gap: 8px; padding: 0 12px; border-radius: 8px; font-size: 14px; text-align: left; color: var(--color-text-body);
      transition: background-color var(--dur-fast), color var(--dur-fast); }
    .role:hover { background: rgb(var(--primary-rgb) / 0.05); color: var(--color-primary); }
    .role.is-on { background: var(--color-surface); box-shadow: var(--shadow-e1); font-weight: 700; color: var(--color-primary); }
    .n { font-size: 13px; font-weight: 400; color: var(--color-text-secondary); }
    .card { padding: 22px 18px; }
    .group-row { display: grid; gap: 2px; padding: 13px 0; border-top: 1px solid var(--color-divider); }
    @media (min-width: 768px) { .card { padding: 28px 32px 24px; } .group-row { grid-template-columns: 190px minmax(0, 1fr); gap: 20px; } }
    fieldset.group-row { padding: 18px 0; }
    .save { position: sticky; bottom: 0; display: flex; align-items: center; gap: 8px; margin: 0 -18px -22px; padding: 14px 18px; border-top: 1px solid var(--color-border-card);
      border-radius: 0 0 var(--radius-hero) var(--radius-hero); background: var(--color-surface); }
    @media (min-width: 768px) { .save { margin: 0 -32px -24px; padding: 14px 32px; } }
  `,
})
export class RolesPanelComponent {
  protected readonly store = inject(SettingsStore);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  private readonly session = inject(SessionStore);

  /** Rol abierto (`?rol=`). */
  readonly rol = input<string | undefined>();

  protected readonly groups = PERMISSION_GROUPS;
  protected readonly plural = plural;
  protected readonly people = (n: number) => plural(n, 'persona', 'personas');
  protected readonly canEdit = computed(() => this.session.can('roles.manage'));

  protected readonly systemRoles = computed(() => {
    const order = Object.keys(ABOUT);
    return this.store.roles().filter((r) => r.is_system).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  });
  protected readonly customRoles = computed(() => this.store.roles().filter((r) => !r.is_system));
  protected readonly roleOptions = computed<SelectOption[]>(() => [...this.systemRoles(), ...this.customRoles()].map((r) => ({ value: r.key, label: r.name })));
  /** Puestos comunes y luego los roles que ya existen. */
  protected readonly baseOptions = computed<SelectOption[]>(() => [
    ...ROLE_TEMPLATES.map((t) => ({ value: t.key, label: `${t.name} (puesto común)` })),
    ...this.roleOptions(),
  ]);
  protected readonly roleKey = computed(() => this.rol() ?? 'admin');
  protected readonly role = computed(() => this.store.roles().find((r) => r.key === this.roleKey()) ?? null);
  protected readonly summary = computed(() => roleSummary(this.role()?.permissions ?? [], this.detail()));

  /** Los módulos completos se nombran en una línea; con esto se abren uno a uno. */
  protected readonly detail = signal(false);

  // Edición de un rol propio
  protected readonly editing = signal(false);
  protected readonly draft = signal<ReadonlySet<Permission>>(new Set());
  protected readonly dName = signal('');
  protected readonly dScoped = signal(false);
  protected readonly changes = computed(() => {
    const r = this.role();
    if (!r) return 0;
    const now = this.draft();
    const flipped = this.groups.flatMap((g) => g.items).filter((p) => now.has(p.key) !== r.permissions.includes(p.key)).length;
    return flipped + Number(this.dName().trim() !== r.name) + Number(this.dScoped() !== r.scoped);
  });

  // Nuevo rol
  protected readonly newOpen = signal(false);
  protected readonly nName = signal('');
  protected readonly nDesc = signal('');
  protected readonly nBase = signal('');
  protected readonly nScoped = signal(false);
  protected readonly newTried = signal(false);
  protected readonly newError = signal<string | null>(null);
  protected readonly newFields = signal<Readonly<Partial<Record<string, string>>>>({});
  /** Rol recién creado: se abre ya en edición. */
  private fresh: string | null = null;

  constructor() {
    effect(() => {
      const r = this.role();
      untracked(() => {
        this.editing.set(false);
        this.detail.set(false);
        if (r && this.fresh === r.key) this.edit();
        this.fresh = r && this.fresh === r.key ? null : this.fresh;
      });
    });
  }

  protected about(r: RoleDef): string {
    if (r.is_system) return ABOUT[r.key as RoleKey] ?? 'Rol del sistema: lo mantiene ARGOS.';
    return r.description ? r.description.replace(/([^.!?…])$/, '$1.') : 'Rol creado por tu empresa.';
  }

  protected pick(key: string): void {
    void this.router.navigate([], { queryParams: { rol: key }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected edit(): void {
    const r = this.role();
    if (!r) return;
    this.draft.set(new Set(r.permissions));
    this.dName.set(r.name);
    this.dScoped.set(r.scoped);
    this.editing.set(true);
  }

  /** Solo se dan permisos que uno tiene (los de alcance propio, *.own, sí). */
  protected grantable(p: Permission): boolean {
    return p.endsWith('.own') || this.session.can(p);
  }
  protected allOn(g: PermissionGroup): boolean {
    return g.items.every((p) => this.draft().has(p.key) || !this.grantable(p.key));
  }
  protected toggle(p: Permission, on: boolean): void {
    this.draft.update((s) => {
      const n = new Set(s);
      if (on) n.add(p);
      else n.delete(p);
      return n;
    });
  }
  protected toggleGroup(g: PermissionGroup): void {
    const on = !this.allOn(g);
    for (const p of g.items) if (this.grantable(p.key)) this.toggle(p.key, on);
  }

  protected async saveRole(r: RoleDef): Promise<void> {
    const name = this.dName().trim();
    const ok = await this.store.updateRole(r, {
      ...(name !== r.name ? { name } : {}),
      ...(this.dScoped() !== r.scoped ? { scoped: this.dScoped() } : {}),
      permissions: [...this.draft()],
    });
    if (ok) this.editing.set(false);
  }

  protected async resetRole(r: RoleDef): Promise<void> {
    const ok = await this.confirm.ask({
      title: `¿Volver ${r.name} a los permisos de ARGOS?`,
      message: 'Se pierden los ajustes que hizo tu empresa en este rol.',
      confirmLabel: 'Restablecer',
    });
    if (ok) await this.store.resetRole(r);
  }

  protected async deleteRole(r: RoleDef): Promise<void> {
    const ok = await this.confirm.ask({
      title: `¿Borrar el rol ${r.name}?`,
      message: 'Nadie lo tiene asignado. Esta acción no se puede deshacer.',
      confirmLabel: 'Borrar rol',
      tone: 'danger',
    });
    if (ok && (await this.store.deleteRole(r))) {
      void this.router.navigate([], { queryParams: { rol: null }, queryParamsHandling: 'merge', replaceUrl: true });
    }
  }

  protected openNew(base: RoleDef | null): void {
    this.nName.set(base ? `${base.name} (copia)` : '');
    this.nDesc.set('');
    this.nBase.set(base?.key ?? '');
    this.nScoped.set(base?.scoped ?? false);
    this.newTried.set(false);
    this.newError.set(null);
    this.newFields.set({});
    this.newOpen.set(true);
  }

  protected async createRole(): Promise<void> {
    this.newTried.set(true);
    const base = [...ROLE_TEMPLATES, ...this.store.roles()].find((r) => r.key === this.nBase());
    if (this.nName().trim().length < 2 || !base) return;
    const res = await this.store.createRole({
      name: this.nName().trim(),
      description: this.nDesc().trim() || null,
      permissions: base.permissions.filter((p) => this.grantable(p)),
      scoped: this.nScoped(),
    });
    if (res instanceof ApiError) {
      const fields = Object.fromEntries(['name', 'permissions'].map((f) => [f, res.field(f)]).filter(([, m]) => m)) as Record<string, string>;
      this.newFields.set(fields);
      if (!Object.keys(fields).length) this.newError.set(res.detail);
      return;
    }
    this.newOpen.set(false);
    this.fresh = res.key;
    this.pick(res.key);
  }
}
