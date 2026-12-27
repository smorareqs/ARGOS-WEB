import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { ConfirmService } from '../../../../core/services/confirm.service';
import { SessionStore } from '../../../../core/store/session.store';
import { AvatarComponent } from '../../../../shared/atoms/avatar/avatar.component';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InkIconComponent } from '../../../../shared/atoms/ink-icon/ink-icon.component';
import { SelectComponent, SelectOption } from '../../../../shared/atoms/select/select.component';
import { EmptyStateComponent } from '../../../../shared/molecules/empty-state/empty-state.component';
import { LeadPanelComponent } from '../../../../shared/molecules/lead-panel/lead-panel.component';
import { PickTileComponent } from '../../../../shared/molecules/pick-tile/pick-tile.component';
import { plural } from '../../../../shared/utils/plural';
import { canGrant } from '../../models/permission-labels';
import { roleAbout, roleInk, rolePhoto, sortRoles } from '../../models/role-look';
import { RoleDef } from '../../services/settings-api.service';
import { SettingsStore } from '../../store/settings.store';
import { RoleBoardComponent } from '../role-board/role-board.component';
import { RoleFormComponent } from '../role-form/role-form.component';
import { RolePeopleComponent } from '../role-people/role-people.component';
import { RoleSaveBarComponent } from '../role-save-bar/role-save-bar.component';
import { tr } from '../../../../core/i18n/i18n';

/** Caras que caben en la portada del rol. */
const MAX_FACES = 5;

/**
 * Roles y permisos (W-O3), hecha para que la opere cualquiera sin ayuda. No hay
 * modo de edición: quien puede cambiar un rol ve sus permisos como interruptores
 * desde que entra, y al tocar uno aparece abajo la barra que dice qué cambió y
 * lo guarda (app-role-save-bar). Todo se puede deshacer.
 *
 * Los roles que trae ARGOS también se ajustan y se devuelven a como venían,
 * menos Administrador, que siempre puede todo. Un rol que puede más que quien
 * mira solo se lee.
 */
@Component({
  selector: 'app-roles-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AvatarComponent,
    ButtonComponent,
    IconComponent,
    InkIconComponent,
    SelectComponent,
    EmptyStateComponent,
    LeadPanelComponent,
    PickTileComponent,
    RoleBoardComponent,
    RoleFormComponent,
    RolePeopleComponent,
    RoleSaveBarComponent,
  ],
  template: `
    <div class="grid grid-cols-1 gap-5 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10">
      <div class="grid gap-2.5 lg:hidden">
        <app-select [options]="roleOptions()" [value]="roleKey()" (valueChange)="pick($event)" [ariaLabel]="tr('Rol')" />
        @if (canManage()) { <app-button variant="tertiary" [full]="true" (pressed)="create(null)"><app-icon name="plus" [size]="16" /> {{ tr('Nuevo rol') }}</app-button> }
      </div>
      <nav class="hidden lg:block" [attr.aria-label]="tr('Roles')">
        @for (r of roles(); track r.id) {
          @if (!r.is_system && roles()[$index - 1]?.is_system) { <h3 class="mb-1 mt-6 px-3 text-[13px] text-text-body">{{ tr('De tu empresa') }}</h3> }
          <button type="button" class="role" [class]="r.key === roleKey() ? 'is-on on-dark' : ''" [attr.aria-current]="r.key === roleKey() || null" (click)="pick(r.key)">
            <app-ink-icon [name]="inkOf(r)" [size]="26" /><span class="min-w-0 flex-1 truncate">{{ r.name }}</span><span class="n tabular" [attr.aria-label]="people(r.members)">{{ r.members || '' }}</span>
          </button>
        }
        @if (canManage()) {
          <app-button class="mt-5" variant="tertiary" [full]="true" (pressed)="create(null)"><app-icon name="plus" [size]="16" /> {{ tr('Nuevo rol') }}</app-button>
        }
      </nav>

      @if (role(); as r) {
        <section class="min-w-0 self-start" [attr.aria-label]="r.name">
          <app-lead-panel nested [photo]="photoOf(r)" [title]="r.name" [hint]="aboutOf(r)">
            <div leadIntro>
              @if (canSeePeople) {
                <button type="button" class="who" (click)="peopleOpen.set(true)">
                  @for (p of faces(); track p.id) { <app-avatar [initials]="p.full_name" [name]="p.full_name" [size]="40" /> }
                  <span>{{ holders(r) }}</span>
                </button>
              } @else {
                <p class="who">{{ holders(r) }}</p>
              }
              <div class="acts">
                @if (canGive()) { <button type="button" class="lead-action" (click)="peopleOpen.set(true)"><app-icon name="user-plus" [size]="16" /> {{ tr('Dar este rol a alguien') }}</button> }
                @if (editable()) { <button type="button" class="lead-action is-ghost" (click)="rename(r)"><app-icon name="pencil" [size]="15" /> {{ tr('Cambiar nombre') }}</button> }
                @if (canManage()) { <button type="button" class="lead-action is-ghost" (click)="create(r)"><app-icon name="copy" [size]="15" /> {{ tr('Crear uno parecido') }}</button> }
                @if (editable() && !r.is_system) { <button type="button" class="lead-action is-ghost" [disabled]="store.busy() === 'delete-role'" (click)="deleteRole(r)"><app-icon name="trash" [size]="15" /> {{ tr('Borrar') }}</button> }
              </div>
            </div>
          </app-lead-panel>

          <div class="body surface-lead">
            <header>
              <div>
                <h2 class="section-title">{{ tr('¿Qué puede hacer?') }}</h2>
                <p>{{ howTo(r) }}</p>
              </div>
              @if (r.customized && editable()) {
                <p class="tuned">{{ tr('Ajustado por tu empresa.') }} <button type="button" (click)="reset(r)">{{ tr('Volver a como venía') }}</button></p>
              }
            </header>
            <app-role-board [editable]="editable()" [permissions]="view().permissions" (permissionsChange)="store.editRole(r, { permissions: $event })" [(open)]="module" />

            <div class="reach">
              <h2 class="section-title">{{ tr('¿Qué propiedades ve?') }}</h2>
              @if (editable()) {
                <div class="scope" role="radiogroup" [attr.aria-label]="tr('¿Qué propiedades ve?')">
                  <app-pick-tile row radio group="rp-scope" ink="building" [label]="tr('Todas las de la empresa')" [checked]="!view().scoped" (picked)="store.editRole(r, { scoped: false })" />
                  <app-pick-tile row radio group="rp-scope" ink="house" [label]="tr('Solo las suyas')" [hint]="tr('Las que le asignan o son de su propiedad')" [checked]="view().scoped" (picked)="store.editRole(r, { scoped: true })" />
                </div>
              } @else {
                <p>{{ r.scoped ? tr('Solo las suyas: las que le asignan o son de su propiedad.') : tr('Todas las de la empresa.') }}</p>
              }
            </div>
            @if (draft(); as d) {
              <app-role-save-bar [role]="r" [edit]="d" [saving]="store.busy() === 'role'" (save)="save(r)" (discard)="store.dropEdit()" />
            }
          </div>
        </section>
        <app-role-people [role]="r" [(open)]="peopleOpen" />
      } @else {
        <app-empty-state kind="search" [title]="tr('Ese rol ya no existe')" [message]="tr('Elige otro de la lista.')" />
      }
    </div>
    <app-role-form [(open)]="formOpen" [rename]="renaming()" [from]="from()" (created)="opened($event)" />
  `,
  styles: `
    :host { display: block; }
    .role { display: flex; width: 100%; height: 44px; align-items: center; gap: 12px; padding: 0 12px; border-radius: 8px; font-size: 14px; text-align: left; color: var(--color-text-body);
      transition: background-color var(--dur-fast), color var(--dur-fast); }
    .role:hover { background: rgb(var(--primary-rgb) / 0.05); color: var(--color-primary); }
    .role.is-on { background: var(--color-primary); font-weight: 700; color: #fff; }
    .n { font-size: 13px; font-weight: 400; color: var(--color-text-secondary); }
    .is-on .n { color: rgb(255 255 255 / 0.8); }
    .who { display: inline-flex; flex-wrap: wrap; align-items: center; margin-top: 18px; font-size: 14px; font-weight: 700; }
    .who app-avatar { border-radius: 50%; box-shadow: 0 0 0 2px var(--color-primary); }
    .who app-avatar + app-avatar { margin-left: -8px; }
    button.who span { text-decoration: underline; text-underline-offset: 5px; }
    .who app-avatar + span { margin-left: 14px; }
    .acts { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
    .acts:empty { display: none; }
    .body { margin-top: 12px; padding: 22px 12px 14px; }
    header { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 10px 28px; margin-bottom: 18px; padding: 0 6px; }
    header p, .reach p { margin-top: 6px; max-width: 62ch; font-size: 14.5px; line-height: 1.5; color: var(--color-text-body); }
    .tuned button { font-weight: 700; color: var(--color-primary); text-decoration: underline; text-underline-offset: 4px; }
    .reach { margin-top: 26px; padding: 24px 6px 8px; border-top: 1px solid rgb(var(--primary-rgb) / 0.14); }
    .scope { display: grid; gap: 10px; margin-top: 16px; }
    @media (min-width: 640px) {
      .body { padding: 28px; }
      header, .reach { padding-inline: 0; }
      .scope { max-width: 720px; grid-template-columns: 1fr 1fr; }
    }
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

  protected readonly inkOf = roleInk;
  protected readonly photoOf = rolePhoto;
  protected readonly people = (n: number) => plural(n, 'persona', 'personas');
  protected readonly canManage = computed(() => this.session.can('roles.manage'));
  protected readonly canSeePeople = this.session.can('users.read');

  protected readonly roles = computed(() => sortRoles(this.store.roles()));
  protected readonly roleOptions = computed<SelectOption[]>(() => this.roles().map((r) => ({ value: r.key, label: r.name })));
  protected readonly roleKey = computed(() => this.rol() ?? 'admin');
  protected readonly role = computed(() => this.roles().find((r) => r.key === this.roleKey()) ?? null);
  protected readonly faces = computed(() => this.store.people().filter((p) => p.role_key === this.roleKey()).slice(0, MAX_FACES));

  /** El rol puede más que quien mira: ni lo cambia ni lo da. */
  private readonly above = computed(() => !canGrant(this.session, this.role()?.permissions ?? []));
  protected readonly editable = computed(() => this.canManage() && this.role()?.key !== 'admin' && !this.above());
  protected readonly canGive = computed(() => this.canSeePeople && this.session.can('users.manage') && !this.above());

  /** Lo que se está cambiando de este rol, y el rol como se ve con eso. */
  protected readonly draft = computed(() => {
    const edit = this.store.roleEdit();
    return edit && edit.id === this.role()?.id ? edit : null;
  });
  protected readonly view = computed(() => this.draft() ?? this.role()!);

  /** Módulo abierto en el tablero. */
  protected readonly module = signal<string | null>(null);
  protected readonly peopleOpen = signal(false);
  protected readonly formOpen = signal(false);
  protected readonly renaming = signal<RoleDef | null>(null);
  protected readonly from = signal<RoleDef | null>(null);

  constructor() {
    void this.store.loadPeople();
    // El panel de personas es de un rol: al abrir otro se cierra.
    effect(() => {
      this.roleKey();
      untracked(() => this.peopleOpen.set(false));
    });
  }

  protected aboutOf(r: RoleDef): string {
    return r.scoped ? `${roleAbout(r)} ${tr('Solo ve sus propiedades asignadas o propias.')}` : roleAbout(r);
  }

  protected holders(r: RoleDef): string {
    return r.members ? (r.members === 1 ? tr('Lo tiene 1 persona') : tr('Lo tienen {0} personas', r.members)) : tr('Nadie lo tiene todavía');
  }

  /** Cómo se usa el tablero, o por qué este rol no se cambia. */
  protected howTo(r: RoleDef): string {
    if (this.editable()) return tr('Toca un módulo y prende o apaga lo que quieras. Nada cambia hasta que guardes.');
    if (!this.canManage()) return tr('Para cambiarlo, pídeselo a quien administra la empresa.');
    if (r.key === 'admin') return tr('Siempre puede todo, para que la empresa no se quede sin quien la maneje. Si quieres uno con menos, crea uno parecido y apágale lo que no.');
    return tr('Este rol puede hacer cosas que tú no. Solo lo cambia alguien que también las tenga.');
  }

  protected async pick(key: string): Promise<void> {
    if (key === this.roleKey()) return;
    if (this.draft()) {
      const leave = await this.confirm.ask({
        title: tr('¿Salir sin guardar?'),
        message: tr('Los cambios de {0} se pierden.', this.role()?.name ?? ''),
        confirmLabel: tr('Salir sin guardar'),
        cancelLabel: tr('Seguir aquí'),
      });
      if (!leave) return;
      this.store.dropEdit();
    }
    this.goTo(key);
  }

  protected create(from: RoleDef | null): void {
    this.renaming.set(null);
    this.from.set(from);
    this.formOpen.set(true);
  }
  protected rename(r: RoleDef): void {
    this.renaming.set(r);
    this.formOpen.set(true);
  }
  /** El rol recién creado se abre, listo para ajustarlo. */
  protected opened(r: RoleDef): void {
    void this.pick(r.key);
  }

  protected async save(r: RoleDef): Promise<void> {
    const losing = r.key === this.session.user()?.roleKey && r.permissions.includes('roles.manage') && !this.view().permissions.includes('roles.manage');
    if (losing) {
      const ok = await this.confirm.ask({
        title: tr('¿Quitarte este permiso a ti?'),
        message: tr('Tú tienes el rol {0}. Después de guardar ya no podrás cambiar permisos: tendrá que hacerlo otra persona.', r.name),
        confirmLabel: tr('Quitármelo'),
        cancelLabel: tr('Seguir aquí'),
        tone: 'danger',
      });
      if (!ok) return;
    }
    await this.store.saveEdit(r);
  }

  protected async reset(r: RoleDef): Promise<void> {
    const ok = await this.confirm.ask({
      title: tr('¿Volver a como venía?'),
      message: tr('{0} queda con el nombre y los permisos que trae ARGOS. Se pierde lo que ajustó tu empresa.', r.name),
      confirmLabel: tr('Volver a como venía'),
    });
    if (ok) await this.store.resetRole(r);
  }

  /** Con gente adentro no se borra: se explica y se lleva a cambiarla. */
  protected async deleteRole(r: RoleDef): Promise<void> {
    if (r.members) {
      const go = await this.confirm.ask({
        title: tr('Primero cambia a quienes lo tienen'),
        message: tr('{0} lo tienen ahora. Dales otro rol y después lo borras.', this.people(r.members)),
        confirmLabel: tr('Ver quién lo tiene'),
      });
      if (go) this.peopleOpen.set(true);
      return;
    }
    const ok = await this.confirm.ask({
      title: tr('¿Borrar el rol {0}?', r.name),
      message: tr('Nadie lo tiene asignado. Esta acción no se puede deshacer.'),
      confirmLabel: tr('Borrar rol'),
      tone: 'danger',
    });
    if (ok && (await this.store.deleteRole(r))) {
      this.store.dropEdit();
      this.goTo(null);
    }
  }

  private goTo(rol: string | null): void {
    void this.router.navigate([], { queryParams: { rol }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
