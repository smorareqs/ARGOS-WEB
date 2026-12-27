import { Injectable, inject, signal } from '@angular/core';
import { BrandPalette } from '../../../core/brand/brand';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { ToastService } from '../../../core/services/toast.service';
import { SessionStore } from '../../../core/store/session.store';
import { plural } from '../../../shared/utils/plural';
import { CompanyChanges, CompanySettings, LogoKind, RoleDef, RoleDraft, RolePerson, SettingsApi } from '../services/settings-api.service';
import { tr } from '../../../core/i18n/i18n';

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
  readonly company = this._company.asReadonly();
  readonly roles = this._roles.asReadonly();
  readonly people = this._people.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly busy = this._busy.asReadonly();
  readonly saveError = this._saveError.asReadonly();
  /** Logo que se está subiendo y su avance (0–100), o null. */
  readonly progress = this._progress.asReadonly();

  async load(): Promise<void> {
    this._loading.set(true);
    this._error.set(null);
    try {
      const [c, r] = await Promise.all([this.api.company(), this.api.roles()]);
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
      this.toast.success(tr('Creaste el rol {0}. Ajusta sus permisos y asígnalo desde Colaboradores.', r.name));
      return r;
    } catch (err) {
      return toApiError(err);
    } finally {
      this._busy.set(null);
    }
  }

  async updateRole(role: RoleDef, changes: Partial<RoleDraft>): Promise<boolean> {
    this._busy.set('role');
    try {
      const r = await this.api.updateRole(role.id, changes);
      this._roles.update((l) => l.map((x) => (x.id === r.id ? r : x)));
      this.toast.success(
        r.members
          ? tr('Guardamos {0}. {1} el cambio en su próxima acción.', r.name, plural(r.members, 'persona verá', 'personas verán'))
          : tr('Guardamos {0}.', r.name),
      );
      return true;
    } catch (err) {
      this.toast.error(toApiError(err).detail);
      return false;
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
