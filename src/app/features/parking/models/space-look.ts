import { InkToolName } from '../../../shared/atoms/ink-tool/ink-tool.component';
import { SpaceKind } from '../services/parking-api.service';
import { tr } from '../../../core/i18n/i18n';

export const KINDS: readonly SpaceKind[] = ['guest', 'visitor', 'staff'];

export const KIND_LOOK: Record<SpaceKind, { readonly label: string; readonly ink: InkToolName }> = {
  guest: { label: tr('Huéspedes'), ink: 'suitcase' },
  visitor: { label: tr('Visitas'), ink: 'people' },
  staff: { label: tr('Personal'), ink: 'badge' },
};

/** Nombres de nivel que se sugieren al escribir. */
export const LEVELS: readonly string[] = [tr('Sótano 1'), tr('Sótano 2'), tr('Nivel 1'), tr('Exterior')];
