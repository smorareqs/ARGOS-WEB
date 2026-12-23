import { Injectable, inject } from '@angular/core';
import { ApiClient } from '../http/http-api';
import { Page } from '../http/page';
import { opsProperties } from '../mocks/demo-ops';
import { DEMO_BUILDINGS } from '../mocks/demo-properties';
import { mockTenantKey } from '../mocks/demo-seed';
import { SessionStore } from '../store/session.store';
import { MOCK_MODULES } from '../tokens/api.tokens';

/** Un edificio o una propiedad, donde puede haber parqueos o áreas comunes. */
export interface Place {
  readonly kind: 'building' | 'property';
  readonly id: string;
  readonly name: string;
}

/** Cómo se manda el lugar al crear: uno de los dos, nunca ambos. */
export type PlaceRef = { readonly building_id: string } | { readonly property_id: string };

export const placeRef = (p: Place): PlaceRef => (p.kind === 'building' ? { building_id: p.id } : { property_id: p.id });

interface Named {
  readonly id: string;
  readonly name: string;
}

/** Los lugares de la empresa: primero edificios y luego propiedades. */
@Injectable({ providedIn: 'root' })
export class PlacesService {
  private readonly http = inject(ApiClient);
  private readonly mocks = inject(MOCK_MODULES);
  private readonly session = inject(SessionStore);

  async list(): Promise<readonly Place[]> {
    const [buildings, properties] = this.mocks.properties ? this.demo() : await this.load();
    return [
      ...buildings.map((b): Place => ({ kind: 'building', id: b.id, name: b.name })),
      ...properties.map((p): Place => ({ kind: 'property', id: p.id, name: `${p.code} · ${p.name}` })),
    ];
  }

  private async load(): Promise<[readonly Named[], readonly (Named & { code: string })[]]> {
    const [b, p] = await Promise.all([
      this.http.get<Page<Named>>('/buildings'),
      this.http.get<Page<Named & { code: string }>>('/properties', { active: 'true', limit: 500 }),
    ]);
    return [b.items, p.items];
  }

  private demo(): [readonly Named[], readonly (Named & { code: string })[]] {
    const tenant = mockTenantKey(this.session.tenant());
    return [DEMO_BUILDINGS[tenant] ?? [], opsProperties(tenant)];
  }
}
