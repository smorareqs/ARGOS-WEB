import { Injectable, inject } from '@angular/core';
import { ApiClient } from '../../../core/http/http-api';
import { FilesApi } from '../../../core/http/files-api';
import { Page } from '../../../core/http/page';
import { BrandPalette } from '../../../core/brand/brand';
import { FeatureFlag, Permission } from '../../../core/auth/permissions';
import { SessionStore } from '../../../core/store/session.store';

/**
 * Contrato de configuración de la empresa (fase01.md §3.7:
 * `/tenants/{id}/settings`, `/tenants/{id}/roles`) · W-O1, W-O3, W-O4.
 */

/** Sonidos de los avisos de la app (backend: internal/core/sound). */
export type SoundKey = 'argos' | 'brisa' | 'campana' | 'gota' | 'system' | 'silent';

export interface CompanySettings {
  readonly name: string;
  readonly legal_name: string;
  readonly nit: string;
  readonly logo_url: string | null;
  /** Logo horizontal para la barra superior. */
  readonly wordmark_url: string | null;
  /** Colores de la empresa; null = los de ARGOS. */
  readonly brand: BrandPalette | null;
  readonly timezone: string;
  readonly currency: string;
  readonly checkin_time: string;
  readonly checkout_time: string;
  readonly checkout_alarm_minutes: number;
  /** Minutos de tolerancia antes de contar una llegada tarde. */
  readonly late_grace_minutes: number;
  readonly notification_sound: SoundKey;
  /** Cada persona puede elegir otro sonido en la app. */
  readonly notification_sound_personal: boolean;
  readonly guest_instructions: string;
  /** Solo lectura: las define el plan (las cambia ARGOS). */
  readonly features: Readonly<Partial<Record<FeatureFlag | 'smart_locks', boolean>>>;
}

/** Campos que la empresa puede cambiar (los omitidos no cambian). */
export type CompanyChanges = Partial<Omit<CompanySettings, 'logo_url' | 'wordmark_url' | 'brand' | 'features'>> & {
  readonly logo_file_id?: string;
  readonly remove_logo?: boolean;
  readonly wordmark_file_id?: string;
  readonly remove_wordmark?: boolean;
  readonly brand?: BrandPalette;
  readonly remove_brand?: boolean;
};

/** `logo` es el cuadrado (selector de empresa, app); `wordmark`, el horizontal. */
export type LogoKind = 'logo' | 'wordmark';

export interface RoleDef {
  readonly id: string;
  readonly key: string;
  readonly name: string;
  readonly description: string | null;
  /** De los de sistema solo se ajustan los permisos (fase08 §1). */
  readonly is_system: boolean;
  readonly scoped: boolean;
  readonly members: number;
  readonly permissions: readonly Permission[];
  /** false solo en Administrador, que siempre tiene todo. */
  readonly editable: boolean;
  /** Rol de sistema con permisos ajustados por la empresa. */
  readonly customized: boolean;
}

export interface RoleDraft {
  readonly name: string;
  readonly description?: string | null;
  readonly permissions: readonly Permission[];
  /** Solo ve sus propiedades asignadas o propias (fase02 §3). */
  readonly scoped?: boolean;
}

/** Servicio puro de configuración. Sin estado. */
export abstract class SettingsApi {
  abstract company(): Promise<CompanySettings>;
  abstract saveCompany(changes: CompanyChanges): Promise<CompanySettings>;
  abstract uploadLogo(kind: LogoKind, file: File, onProgress?: (pct: number) => void): Promise<CompanySettings>;
  abstract removeLogo(kind: LogoKind): Promise<CompanySettings>;
  abstract roles(): Promise<readonly RoleDef[]>;
  abstract createRole(draft: RoleDraft): Promise<RoleDef>;
  abstract updateRole(id: string, changes: Partial<RoleDraft>): Promise<RoleDef>;
  /** Vuelve un rol de sistema a los permisos de ARGOS. */
  abstract resetRole(id: string): Promise<RoleDef>;
  abstract deleteRole(id: string): Promise<void>;
}

@Injectable()
export class HttpSettingsApi extends SettingsApi {
  private readonly http = inject(ApiClient);
  private readonly files = inject(FilesApi);
  private readonly session = inject(SessionStore);

  private get base(): string {
    return `/tenants/${this.session.tenant()?.id}`;
  }

  company(): Promise<CompanySettings> {
    return this.http.get<CompanySettings>(`${this.base}/settings`);
  }
  saveCompany(changes: CompanyChanges): Promise<CompanySettings> {
    return this.http.patch<CompanySettings>(`${this.base}/settings`, changes);
  }
  async uploadLogo(kind: LogoKind, file: File, onProgress?: (pct: number) => void): Promise<CompanySettings> {
    const id = await this.files.upload(file, { module: 'tenant', kind }, onProgress);
    return this.saveCompany({ [`${kind}_file_id`]: id });
  }
  removeLogo(kind: LogoKind): Promise<CompanySettings> {
    return this.saveCompany({ [`remove_${kind}`]: true });
  }
  async roles(): Promise<readonly RoleDef[]> {
    return (await this.http.get<Page<RoleDef>>(`${this.base}/roles`)).items;
  }
  createRole(draft: RoleDraft): Promise<RoleDef> {
    return this.http.post<RoleDef>(`${this.base}/roles`, draft);
  }
  updateRole(id: string, changes: Partial<RoleDraft>): Promise<RoleDef> {
    return this.http.patch<RoleDef>(`${this.base}/roles/${id}`, changes);
  }
  resetRole(id: string): Promise<RoleDef> {
    return this.http.post<RoleDef>(`${this.base}/roles/${id}/reset`, {});
  }
  deleteRole(id: string): Promise<void> {
    return this.http.delete<void>(`${this.base}/roles/${id}`);
  }
}
