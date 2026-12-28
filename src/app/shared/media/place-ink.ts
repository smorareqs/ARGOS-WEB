import { InkToolName } from '../atoms/ink-tool/ink-tool.component';

/** Dibujo a tinta de cada tipo de propiedad (fichas, mapa y formularios). */
export const PLACE_INK: Record<'apartment' | 'house' | 'room' | 'other', InkToolName> = {
  apartment: 'building',
  house: 'house',
  room: 'bed',
  other: 'key',
};
