import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Permission, RoleKey } from '../../../../core/auth/permissions';
import { ApiError } from '../../../../core/http/api-error';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { SessionStore } from '../../../../core/store/session.store';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InkIconComponent, InkIconName } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { SelectComponent, SelectOption } from '../../../../shared/atoms/select/select.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { LeadPanelComponent } from '../../../../shared/molecules/lead-panel/lead-panel.component';
import { FormSheetComponent } from '../../../../shared/molecules/form-sheet/form-sheet.component';
import { PickTileComponent } from '../../../../shared/molecules/pick-tile/pick-tile.component';
import { PHOTOS, Photo } from '../../../../shared/media/photos';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { plural } from '../../../../shared/utils/plural';
import { PERMISSION_GROUPS, roleAccess } from '../../models/permission-labels';
import { RoleDef } from '../../services/settings-api.service';
import { SettingsStore } from '../../store/settings.store';
import { RoleBoardComponent } from '../role-board/role-board.component';
import { tr } from '../../../../core/i18n/i18n';

/** Para qué es cada rol del sistema, en una línea. El orden es el de la lista. */
const ABOUT: Partial<Record<RoleKey, string>> = {
  admin: tr('Maneja la empresa completa: la operación, el equipo y la configuración.'),
  supervisor: tr('Dirige la operación del día. No cambia la configuración ni ve la nómina.'),
  housekeeper: tr('Organiza las limpiezas, valida el trabajo y arma los turnos de su área.'),
  maintenance_lead: tr('Recibe las incidencias, las asigna y cuida los equipos.'),
  cleaner: tr('Hace desde la app las limpiezas que le asignan.'),
  maintenance: tr('Resuelve desde la app las incidencias que le asignan.'),
  security: tr('Ve quién entra y quién sale, y atiende los avisos de salida.'),
  owner: tr('Consulta sus propiedades, sus reservas y sus números.'),
};

/** Con qué trabaja cada quien; los roles propios llevan un gafete. */
const ROLE_INK: Partial<Record<RoleKey, InkIconName>> = {
  admin: 'key',
  supervisor: 'clipboard',
  housekeeper: 'broom',
  maintenance_lead: 'gear',
  cleaner: 'bucket',
  maintenance: 'wrench',
  security: 'shield',
  owner: 'house',
};

/** La foto de cada rol: su trabajo o lo que cuida. */
const ROLE_PHOTO: Partial<Record<RoleKey, Photo>> = {
  admin: PHOTOS.beachPool,
  supervisor: PHOTOS.brightRoom,
  housekeeper: PHOTOS.cleaning,
  cleaner: PHOTOS.cleaning,
  maintenance_lead: PHOTOS.maintenance,
  maintenance: PHOTOS.maintenance,
  security: PHOTOS.whiteVilla,
  owner: PHOTOS.lakeRoom,
};

/** Caras que caben en la portada del rol. */
const MAX_FACES = 5;

/**
 * Roles y permisos (W-O3). Cada rol abre con su foto, qué hace y las caras de
 * quienes lo tienen; debajo, su tablero de acceso (app-role-board), el mismo
 * para leer y para editar. Solo se editan los roles propios: los del sistema
 * los mantiene ARGOS y se duplican para ajustarlos. Nadie puede dar un permiso
 * que no tiene.
 */
@Component({
  selector: 'app-roles-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    AvatarComponent,
    ButtonComponent,
    IconComponent,
    InkIconComponent,
    InputComponent,
    SelectComponent,
    EmptyStateComponent,
    FormFieldComponent,
    FormSheetComponent,
    DrawerComponent,
    LeadPanelComponent,
    PickTileComponent,
    RoleBoardComponent,
  ],
  template: `
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10">
      <div class="lg:hidden">
        <app-select [options]="roleOptions()" [value]="roleKey()" (valueChange)="pick($event)" [ariaLabel]="tr('Rol')" />
      </div>
      <nav class="hidden lg:block" [attr.aria-label]="tr('Roles')">
        @for (r of systemRoles(); track r.id) {
          <button type="button" class="role" [class]="r.key === roleKey() ? 'is-on on-dark' : ''" [attr.aria-current]="r.key === roleKey() || null" (click)="pick(r.key)">
            <app-ink-icon [name]="inkOf(r)" [size]="26" /><span class="min-w-0 flex-1 truncate">{{ r.name }}</span><span class="n tabular" [attr.aria-label]="people(r.members)">{{ r.members || '' }}</span>
          </button>
        }
        <h3 class="mb-1 mt-6 px-3 text-[13px] text-text-body">{{ tr('De tu empresa') }}</h3>
        @for (r of customRoles(); track r.id) {
          <button type="button" class="role" [class]="r.key === roleKey() ? 'is-on on-dark' : ''" [attr.aria-current]="r.key === roleKey() || null" (click)="pick(r.key)">
            <app-ink-icon [name]="inkOf(r)" [size]="26" /><span class="min-w-0 flex-1 truncate">{{ r.name }}</span><span class="n tabular" [attr.aria-label]="people(r.members)">{{ r.members || '' }}</span>
          </button>
        }
        @if (canEdit()) {
          <button type="button" class="role !text-action" (click)="openNew(null)"><app-icon name="plus" [size]="15" /> {{ tr('Nuevo rol') }}</button>
        } @else if (!customRoles().length) {
          <p class="px-3 text-[13px] text-text-secondary">{{ tr('Ninguno todavía.') }}</p>
        }
      </nav>

      @if (role(); as r) {
        <section class="min-w-0 self-start" [attr.aria-label]="r.name">
          <app-lead-panel nested [style.--lead-min]="editing() ? '0px' : null" [photo]="photoOf(r)" [title]="editing() ? dName().trim() || r.name : r.name" [hint]="editing() ? reach() : about(r)">
            @if (r.members && !editing()) {
              <a leadIntro routerLink="/colaboradores" [queryParams]="{ rol: r.key }" class="who">
                @for (p of faces(); track p.id) { <app-avatar [initials]="p.full_name" [name]="p.full_name" [size]="40" /> }
                <span>{{ r.members === 1 ? tr('Ver a la persona con este rol') : tr('Ver a las {0} personas con este rol', r.members) }}</span>
              </a>
            }
            @if (canEdit() && !editing()) {
              <div leadAction class="flex flex-wrap gap-2.5">
                @if (r.is_system) {
                  <button type="button" class="lead-action" (click)="openNew(r)"><app-icon name="copy" [size]="15" /> {{ tr('Duplicar y ajustar') }}</button>
                } @else {
                  <button type="button" class="lead-action" (click)="edit()"><app-icon name="pencil" [size]="15" /> {{ tr('Editar rol') }}</button>
                  @if (!r.members) {
                    <button type="button" class="lead-action is-ghost" [disabled]="store.busy() === 'delete-role'" (click)="deleteRole(r)">{{ tr('Borrar') }}</button>
                  }
                }
              </div>
            }
          </app-lead-panel>
          <div class="body surface-lead">
            @if (editing()) {
              <div class="basics">
                <app-form-field [label]="tr('Nombre')" for="rp-name"><app-input inputId="rp-name" [maxlength]="128" [(value)]="dName" /></app-form-field>
                <app-form-field [label]="tr('Qué propiedades ve')">
                  <div class="scope" role="radiogroup" [attr.aria-label]="tr('Qué propiedades ve')">
                    <app-pick-tile row radio group="rp-scope" ink="building" [label]="tr('Todas las de la empresa')" [checked]="!dScoped()" (picked)="dScoped.set(false)" />
                    <app-pick-tile row radio group="rp-scope" ink="house" [label]="tr('Solo las suyas')" [hint]="tr('Asignadas o propias')" [checked]="dScoped()" (picked)="dScoped.set(true)" />
                  </div>
                </app-form-field>
              </div>
              <app-role-board [editable]="true" [(permissions)]="draft" [(open)]="module" />
              <footer class="save">
                <span class="mr-auto text-[13px] text-text-body" role="status">{{ !draft().length ? tr('Marca al menos un permiso.') : changes() ? tr('{0} sin guardar', plural(changes(), 'cambio', 'cambios')) : tr('Sin cambios') }}</span>
                <app-button variant="ghost" size="sm" (pressed)="editing.set(false)">{{ tr('Cancelar') }}</app-button>
                <app-button size="sm" [disabled]="!changes() || !draft().length || dName().trim().length < 2" [loading]="store.busy() === 'role'" (pressed)="saveRole(r)">{{ tr('Guardar') }}</app-button>
              </footer>
            } @else {
              <app-role-board [permissions]="r.permissions" [(open)]="module" />
            }
          </div>
        </section>
      } @else {
        <app-empty-state kind="search" [title]="tr('Ese rol ya no existe')" [message]="tr('Elige otro de la lista.')" />
      }
    </div>

    <app-drawer [open]="newOpen()" (openChange)="!$event && newOpen.set(false)" [label]="tr('Nuevo rol')" [width]="460">
      @if (newOpen()) {
        <app-form-sheet
          [eyebrow]="tr('Roles y permisos')"
          [title]="tr('Nuevo rol')"
          [subtitle]="tr('Empieza con los permisos de otro y luego ajusta los que quieras.')"
          spot="roles"
          [submitLabel]="tr('Crear rol')"
          [saving]="store.busy() === 'create-role'"
          [error]="newError()"
          (submitted)="createRole()"
          (cancel)="newOpen.set(false)"
        >
          <app-form-field [label]="tr('Nombre')" for="nr-name" [required]="true" [error]="newFields()['name'] ?? (newTried() && nName().trim().length < 2 ? tr('Escribe un nombre de al menos 2 letras.') : null)">
            <app-input inputId="nr-name" [placeholder]="tr('Ej. Supervisor de noche')" [(value)]="nName" />
          </app-form-field>
          <app-form-field [label]="tr('Descripción')" for="nr-desc" [optional]="true">
            <app-input inputId="nr-desc" [placeholder]="tr('Para qué sirve, en una línea')" [(value)]="nDesc" />
          </app-form-field>
          <app-form-field [label]="tr('Empezar con los permisos de')" [error]="newFields()['permissions'] ?? (newTried() && !nBase() ? tr('Elige un rol de partida.') : null)">
            <div class="bases" role="radiogroup" [attr.aria-label]="tr('Rol de partida')">
              @for (r of allRoles(); track r.id) {
                <app-pick-tile row radio group="nr-base" [ink]="inkOf(r)" [label]="r.name" [checked]="nBase() === r.key" (picked)="nBase.set(r.key)" />
              }
            </div>
          </app-form-field>
          <app-pick-tile row ink="house" [label]="tr('Solo ve sus propiedades')" [hint]="tr('Asignadas o propias')" [checked]="nScoped()" (picked)="nScoped.set($event)" />
          <p class="text-[12.5px] text-text-secondary">{{ tr('Solo se copian los permisos que tú también tienes.') }}</p>
        </app-form-sheet>
      }
    </app-drawer>
  `,
  styles: `
    :host { display: block; }
    .role { display: flex; width: 100%; height: 44px; align-items: center; gap: 12px; padding: 0 12px; border-radius: 8px; font-size: 14px; text-align: left; color: var(--color-text-body);
      transition: background-color var(--dur-fast), color var(--dur-fast); }
    .role:hover { background: rgb(var(--primary-rgb) / 0.05); color: var(--color-primary); }
    .role.is-on { background: var(--color-primary); font-weight: 700; color: #fff; }
    .n { font-size: 13px; font-weight: 400; color: var(--color-text-secondary); }
    .is-on .n { color: rgb(255 255 255 / 0.8); }
    .who { display: inline-flex; flex-wrap: wrap; align-items: center; margin-top: 20px; font-size: 14px; font-weight: 700; }
    .who app-avatar { border-radius: 50%; box-shadow: 0 0 0 2px var(--color-primary); }
    .who app-avatar + app-avatar { margin-left: -8px; }
    .who span { text-decoration: underline; text-underline-offset: 5px; }
    .who app-avatar + span { margin-left: 14px; }
    .body { margin-top: 12px; padding: 14px 12px; }
    .basics { display: grid; gap: 20px; margin-bottom: 18px; padding: 8px 4px 22px; border-bottom: 1px solid rgb(var(--primary-rgb) / 0.14); }
    .scope, .bases { display: grid; gap: 10px; }
    .save { position: sticky; bottom: 0; z-index: 1; display: flex; align-items: center; gap: 8px; margin: 14px -12px -14px; padding: 14px 16px; border-top: 1px solid var(--color-border-card);
      border-radius: 0 0 var(--radius-hero) var(--radius-hero); background: var(--color-surface); }
    @media (min-width: 640px) {
      .scope, .bases { grid-template-columns: 1fr 1fr; }
      .body { padding: 18px 18px 22px; }
      .basics { padding: 10px 14px 26px; }
      .save { margin: 18px -18px -22px; padding: 14px 32px; }
    }
    @media (min-width: 1200px) { .basics { grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr); gap: 32px; } }
  `,
})
export class RolesPanelComponent {
  protected readonly tr = tr;
  protected readonly store = inject(SettingsStore);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  private readonly session = inject(SessionStore);

  /** Rol abierto (`?rol=`). */
  readonly rol = input<string | undefined>();

  protected readonly inkOf = (r: RoleDef): InkIconName => ROLE_INK[r.key as RoleKey] ?? 'badge';
  protected readonly photoOf = (r: RoleDef): Photo => ROLE_PHOTO[r.key as RoleKey] ?? PHOTOS.patioHouse;
  protected readonly plural = plural;
  protected readonly people = (n: number) => plural(n, 'persona', 'personas');
  protected readonly canEdit = computed(() => this.session.can('roles.manage'));

  protected readonly systemRoles = computed(() => {
    const order = Object.keys(ABOUT);
    return this.store.roles().filter((r) => r.is_system).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  });
  protected readonly customRoles = computed(() => this.store.roles().filter((r) => !r.is_system));
  protected readonly allRoles = computed(() => [...this.systemRoles(), ...this.customRoles()]);
  protected readonly roleOptions = computed<SelectOption[]>(() => this.allRoles().map((r) => ({ value: r.key, label: r.name })));
  protected readonly roleKey = computed(() => this.rol() ?? 'admin');
  protected readonly role = computed(() => this.store.roles().find((r) => r.key === this.roleKey()) ?? null);
  protected readonly faces = computed(() => this.store.people().filter((p) => p.role_key === this.roleKey()).slice(0, MAX_FACES));

  /** Módulo abierto en el tablero. */
  protected readonly module = signal<string | null>(null);

  // Edición de un rol propio
  protected readonly editing = signal(false);
  protected readonly draft = signal<readonly Permission[]>([]);
  protected readonly dName = signal('');
  protected readonly dScoped = signal(false);
  protected readonly changes = computed(() => {
    const r = this.role();
    if (!r) return 0;
    const now = new Set(this.draft());
    const flipped = PERMISSION_GROUPS.flatMap((g) => g.items).filter((p) => now.has(p.key) !== r.permissions.includes(p.key)).length;
    return flipped + Number(this.dName().trim() !== r.name) + Number(this.dScoped() !== r.scoped);
  });
  /** Hasta dónde llega el rol tal como va quedando. */
  protected readonly reach = computed(() => {
    const all = roleAccess(this.draft());
    return tr('Entra a {0} de {1} módulos con {2}.', all.filter((m) => m.level !== 'none').length, all.length, plural(this.draft().length, 'permiso', 'permisos'));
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
    void this.store.loadPeople();
    effect(() => {
      const r = this.role();
      untracked(() => {
        this.editing.set(false);
        if (r && this.fresh === r.key) this.edit();
        this.fresh = r && this.fresh === r.key ? null : this.fresh;
      });
    });
  }

  protected about(r: RoleDef): string {
    return r.scoped ? `${this.purpose(r)} ${tr('Solo ve sus propiedades asignadas o propias.')}` : this.purpose(r);
  }
  private purpose(r: RoleDef): string {
    if (r.is_system) return ABOUT[r.key as RoleKey] ?? tr('Rol del sistema: lo mantiene ARGOS.');
    return r.description ? r.description.replace(/([^.!?…])$/, '$1.') : tr('Rol creado por tu empresa.');
  }

  protected async pick(key: string): Promise<void> {
    if (key === this.roleKey()) return;
    if (this.editing() && this.changes()) {
      const leave = await this.confirm.ask({
        title: tr('¿Salir sin guardar?'),
        message: tr('Los cambios de {0} se pierden.', this.role()?.name ?? ''),
        confirmLabel: tr('Salir sin guardar'),
      });
      if (!leave) return;
    }
    void this.router.navigate([], { queryParams: { rol: key }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected edit(): void {
    const r = this.role();
    if (!r) return;
    this.draft.set(r.permissions);
    this.dName.set(r.name);
    this.dScoped.set(r.scoped);
    this.editing.set(true);
  }

  /** Solo se copian permisos que uno tiene (los de alcance propio, *.own, sí). */
  private grantable(p: Permission): boolean {
    return p.endsWith('.own') || this.session.can(p);
  }

  protected async saveRole(r: RoleDef): Promise<void> {
    const name = this.dName().trim();
    const ok = await this.store.updateRole(r, {
      ...(name !== r.name ? { name } : {}),
      ...(this.dScoped() !== r.scoped ? { scoped: this.dScoped() } : {}),
      permissions: this.draft(),
    });
    if (ok) this.editing.set(false);
  }

  protected async deleteRole(r: RoleDef): Promise<void> {
    const ok = await this.confirm.ask({
      title: tr('¿Borrar el rol {0}?', r.name),
      message: tr('Nadie lo tiene asignado. Esta acción no se puede deshacer.'),
      confirmLabel: tr('Borrar rol'),
      tone: 'danger',
    });
    if (ok && (await this.store.deleteRole(r))) {
      void this.router.navigate([], { queryParams: { rol: null }, queryParamsHandling: 'merge', replaceUrl: true });
    }
  }

  protected openNew(base: RoleDef | null): void {
    this.nName.set(base ? tr('{0} (copia)', base.name) : '');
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
    const base = this.store.roles().find((r) => r.key === this.nBase());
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
    void this.pick(res.key);
  }
}
