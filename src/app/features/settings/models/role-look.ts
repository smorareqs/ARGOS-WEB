import { RoleKey } from '../../../core/auth/permissions';
import { InkIconName } from '../../../shared/atoms/ink-icon/ink-icon.component';
import { PHOTOS, Photo } from '../../../shared/media/photos';
import { RoleDef } from '../services/settings-api.service';
import { tr } from '../../../core/i18n/i18n';

interface RoleLook {
  /** Para qué es, en una línea. */
  readonly about: string;
  /** Con qué trabaja. */
  readonly ink: InkIconName;
  /** Su trabajo o lo que cuida. */
  readonly photo: Photo;
}

/** Los roles que trae ARGOS, en el orden de la lista. */
const LOOKS: Partial<Record<RoleKey, RoleLook>> = {
  admin: { ink: 'key', photo: PHOTOS.beachPool, about: tr('Maneja la empresa completa: la operación, el equipo y la configuración.') },
  supervisor: { ink: 'clipboard', photo: PHOTOS.brightRoom, about: tr('Dirige la operación del día. No cambia la configuración ni ve la nómina.') },
  housekeeper: { ink: 'broom', photo: PHOTOS.cleaning, about: tr('Organiza las limpiezas, valida el trabajo y arma los turnos de su área.') },
  maintenance_lead: { ink: 'gear', photo: PHOTOS.maintenance, about: tr('Recibe las incidencias, las asigna y cuida los equipos.') },
  cleaner: { ink: 'bucket', photo: PHOTOS.cleaning, about: tr('Hace desde la app las limpiezas que le asignan.') },
  maintenance: { ink: 'wrench', photo: PHOTOS.maintenance, about: tr('Resuelve desde la app las incidencias que le asignan.') },
  security: { ink: 'shield', photo: PHOTOS.whiteVilla, about: tr('Ve quién entra y quién sale, y atiende los avisos de salida.') },
  owner: { ink: 'house', photo: PHOTOS.lakeRoom, about: tr('Consulta sus propiedades, sus reservas y sus números.') },
};

const lookOf = (r: RoleDef): RoleLook | undefined => LOOKS[r.key as RoleKey];

/** Los roles propios llevan un gafete. */
export const roleInk = (r: { readonly key: string }): InkIconName => LOOKS[r.key as RoleKey]?.ink ?? 'badge';
export const rolePhoto = (r: RoleDef): Photo => lookOf(r)?.photo ?? PHOTOS.patioHouse;

/**
 * Qué hace el rol. Manda lo que escribió la empresa; si ajustó uno de los que
 * trae ARGOS, la línea de fábrica ya podría no ser cierta y se dice eso.
 */
export function roleAbout(r: RoleDef): string {
  if (r.description) return r.description.replace(/([^.!?…])$/, '$1.');
  if (r.customized) return tr('Tu empresa ajustó lo que puede hacer.');
  return lookOf(r)?.about ?? tr('Rol creado por tu empresa.');
}

/** Primero los de ARGOS, en su orden; después los de la empresa. */
export function sortRoles(roles: readonly RoleDef[]): readonly RoleDef[] {
  const order = Object.keys(LOOKS);
  const at = (r: RoleDef) => (r.is_system ? order.indexOf(r.key) : order.length);
  return [...roles].sort((a, b) => at(a) - at(b));
}
