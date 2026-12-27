import { Injectable, inject, signal } from '@angular/core';
import { Permission } from '../../../core/auth/permissions';
import { BrandPalette } from '../../../core/brand/brand';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { ToastService } from '../../../core/services/toast.service';
import { SessionStore } from '../../../core/store/session.store';
import { plural } from '../../../shared/utils/plural';
import { CompanyChanges, CompanySettings, LogoKind, RoleDef, RoleDraft, RolePerson, SettingsApi } from '../services/settings-api.service';
import { tr } from '../../../core/i18n/i18n';

/** Un rol a medio editar: lo que se tocó y todavía no se guarda. */
export interface RoleEdit {
  readonly id: string;
  readonly permissions: readonly Permission[];
  readonly scoped: boolean;
}

const sameAs = (r: RoleDef, e: RoleEdit) =>
  e.scoped === r.scoped && e.permissions.length === r.permissions.length && e.permissions.every((p) => r.permissions.includes(p));

/** Tienda de Configuración (W-O1, W-O3, W-O4). Vive con la pantalla. */
@Injectable()
export class SettingsStore {
  private readonly api = inject(SettingsApi);
  private readonly toast = inject(ToastService);
  private readonly session = inject(SessionStore);
  private readonly _company = signal<CompanySettings | null>(null);
  private readonly _roles = signal<readonly RoleDef[]>([]);
  private readonly _people = signal<readonly RolePerson[]>([]);
  private readonly _loading = signal(true);
  private readonly _error = signal<string | null>(null);
  private readonly _busy = signal<string | null>(null);
  private readonly _saveError = signal<ApiError | null>(null);
  private readonly _progress = signal<{ readonly kind: LogoKind; readonly pct: number } | null>(null);
  private readonly _edit = signal<RoleEdit | null>(null);
  readonly company = this._company.asReadonly();
  readonly roles = this._roles.asReadonly();
  readonly people = this._people.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly busy = this._busy.asReadonly();
  readonly saveError = this._saveError.asReadonly();
  /** Logo que se está subiendo y su avance (0–100), o null. */
  readonly progress = this._progress.asReadonly();
  /** Vive aquí, no en la pestaña: si alguien va a mirar otra, al volver sigue donde iba. */
  readonly roleEdit = this._edit.asReadonly();

  async load(): Promise<void> {
    this._loading.set(true);
    this._error.set(null);
    try {
      // Se pide solo lo que esta persona puede ver: hay quien entra nada más a los roles o a la facturación.
      const [c, r] = await Promise.all([
        this.session.can('tenant.settings') ? this.api.company() : null,
        this.session.canAny(['roles.manage', 'users.read']) ? this.api.roles() : [],
      ]);
      this._company.set(c);
      this._roles.set(r);
    } catch (err) {
      this._error.set(toApiError(err).detail);
    } finally {
      this._loading.set(false);
    }
  }

  /** Las caras de cada rol. Es un adorno: si falla o no hay permiso, el rol se lee igual. */
  async loadPeople(): Promise<void> {
    if (!this.session.can('users.read')) return;
    this._people.set(await this.api.people().catch(() => []));
  }

  /** Al abrir otra sección no debe quedar el error de la anterior. */
  clearErrors(): void {
    this._saveError.set(null);
  }

  async saveCompany(changes: CompanyChanges): Promise<boolean> {
    this._busy.set('company');
    this._saveError.set(null);
    try {
      const before = this._company();
      this._company.set(await this.api.saveCompany(changes));
      this.toast.success(tr('Cambios guardados.'));
      if (before?.name !== this._company()?.name) void this.session.reload();
      return true;
    } catch (err) {
      const e = toApiError(err);
      this._saveError.set(e);
      const rest = e.rest('name', 'legal_name', 'nit', 'timezone', 'currency', 'checkin_time', 'checkout_time', 'checkout_alarm_minutes', 'guest_instructions');
      if (rest) this.toast.error(rest);
      return false;
    } finally {
      this._busy.set(null);
    }
  }

  async uploadLogo(kind: LogoKind, file: File): Promise<void> {
    this._progress.set({ kind, pct: 0 });
    await this.saveBrand(tr('Logo actualizado.'), () => this.api.uploadLogo(kind, file, (pct) => this._progress.set({ kind, pct })));
    this._progress.set(null);
  }

  removeLogo(kind: LogoKind): Promise<boolean> {
    return this.saveBrand(tr('Quitamos el logo.'), () => this.api.removeLogo(kind));
  }

  /** Guarda los colores de la empresa; null vuelve a los de ARGOS. */
  savePalette(palette: BrandPalette | null): Promise<boolean> {
    return this.saveBrand(palette ? tr('Colores guardados. Tu equipo los verá al recargar.') : tr('Volviste a los colores de ARGOS.'), () =>
      this.api.saveCompany(palette ? { brand: palette } : { remove_brand: true }),
    );
  }

  /** La barra superior y los colores salen de /auth/me: se vuelve a leer. */
  private async saveBrand(done: string, save: () => Promise<CompanySettings>): Promise<boolean> {
    this._busy.set('brand');
    try {
      this._company.set(await save());
      await this.session.reload();
      this.toast.success(done);
      return true;
    } catch (err) {
      const e = toApiError(err);
      this.toast.error(e.errors[0]?.message ?? e.detail);
      return false;
    } finally {
      this._busy.set(null);
    }
  }

  async createRole(draft: RoleDraft): Promise<RoleDef | ApiError> {
    this._busy.set('create-role');
    try {
      const r = await this.api.createRole(draft);
      this._roles.update((l) => [...l, r]);
      this.toast.success(tr('Creaste el rol {0}. Ajusta lo que puede hacer y dáselo a quien quieras.', r.name));
      return r;
    } catch (err) {
      return toApiError(err);
    } finally {
      this._busy.set(null);
    }
  }

  /** Anota un cambio sin guardarlo; si todo vuelve a quedar como estaba, no hay nada que guardar. */
  editRole(role: RoleDef, changes: Partial<Omit<RoleEdit, 'id'>>): void {
    const before = this._edit()?.id === role.id ? this._edit() : null;
    const next: RoleEdit = { id: role.id, permissions: before?.permissions ?? role.permissions, scoped: before?.scoped ?? role.scoped, ...changes };
    this._edit.set(sameAs(role, next) ? null : next);
  }

  dropEdit(): void {
    this._edit.set(null);
  }

  /** Guarda lo anotado en el rol. Se puede deshacer desde el aviso. */
  async saveEdit(role: RoleDef): Promise<boolean> {
    const edit = this._edit();
    if (edit?.id !== role.id) return false;
    const before = { permissions: role.permissions, scoped: role.scoped };
    const saved = await this.changeRole(() => this.api.updateRole(role.id, { permissions: edit.permissions, scoped: edit.scoped }));
    if (saved instanceof ApiError) {
      this.toast.error(saved.errors[0]?.message ?? saved.detail);
      return false;
    }
    this._edit.set(null);
    this.toast.success(this.savedMessage(saved), { label: tr('Deshacer'), run: () => void this.undoRole(saved, before) });
    return true;
  }

  /** Cambia el nombre o la descripción. Devuelve el error para mostrarlo en su campo. */
  async renameRole(role: RoleDef, changes: Pick<RoleDraft, 'name' | 'description'>): Promise<ApiError | null> {
    const saved = await this.changeRole(() => this.api.updateRole(role.id, changes));
    if (saved instanceof ApiError) return saved;
    this.toast.success(tr('Guardamos {0}.', saved.name));
    return null;
  }

  /** Deja un rol de los que trae ARGOS como venía. */
  async resetRole(role: RoleDef): Promise<void> {
    const saved = await this.changeRole(() => this.api.resetRole(role.id));
    if (saved instanceof ApiError) {
      this.toast.error(saved.detail);
      return;
    }
    this._edit.set(null);
    this.toast.success(tr('{0} volvió a como venía.', saved.name));
  }

  /** Le da un rol a alguien, en lugar del que tenía. Se puede deshacer desde el aviso. */
  async giveRole(person: RolePerson, roleKey: string, undoable = true): Promise<void> {
    if (person.role_key === roleKey) return;
    this._busy.set(`give-${person.id}`);
    try {
      const next = { ...person, role_key: (await this.api.giveRole(person.id, roleKey)).role_key };
      this._people.update((l) => l.map((p) => (p.id === person.id ? next : p)));
      const moved = (r: RoleDef) => Number(r.key === next.role_key) - Number(r.key === person.role_key);
      this._roles.update((l) => l.map((r) => ({ ...r, members: Math.max(0, r.members + moved(r)) })));
      const role = this._roles().find((r) => r.key === next.role_key)?.name ?? '';
      this.toast.success(
        tr('{0} ahora es {1}.', person.full_name.split(' ')[0], role),
        undoable ? { label: tr('Deshacer'), run: () => void this.giveRole(next, person.role_key, false) } : undefined,
      );
    } catch (err) {
      this.toast.error(toApiError(err).errors[0]?.message ?? toApiError(err).detail);
    } finally {
      this._busy.set(null);
    }
  }

  private savedMessage(r: RoleDef): string {
    return r.members
      ? tr('Guardamos {0}. {1} el cambio en su próxima acción.', r.name, plural(r.members, 'persona verá', 'personas verán'))
      : tr('Guardamos {0}.', r.name);
  }

  private async undoRole(role: RoleDef, before: Omit<RoleEdit, 'id'>): Promise<void> {
    const saved = await this.changeRole(() => this.api.updateRole(role.id, before));
    if (saved instanceof ApiError) this.toast.error(saved.detail);
    else this.toast.show(tr('Listo: {0} quedó como estaba.', saved.name));
  }

  private async changeRole(save: () => Promise<RoleDef>): Promise<RoleDef | ApiError> {
    this._busy.set('role');
    try {
      const r = await save();
      this._roles.update((l) => l.map((x) => (x.id === r.id ? r : x)));
      // Quien cambia su propio rol ve de una vez el panel como le queda.
      if (r.key === this.session.user()?.roleKey) await this.session.reload().catch(() => undefined);
      return r;
    } catch (err) {
      return toApiError(err);
    } finally {
      this._busy.set(null);
    }
  }

  async deleteRole(role: RoleDef): Promise<boolean> {
    this._busy.set('delete-role');
    try {
      await this.api.deleteRole(role.id);
      this._roles.update((l) => l.filter((x) => x.id !== role.id));
      this.toast.show(tr('Borraste el rol {0}.', role.name));
      return true;
    } catch (err) {
      this.toast.error(toApiError(err).detail);
      return false;
    } finally {
      this._busy.set(null);
    }
  }
}
