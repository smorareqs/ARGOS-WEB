import { FlagCode } from '../../../shared/atoms/flag/flag.component';
import { PHOTOS, Photo } from '../../../shared/media/photos';
import { tr } from '../../../core/i18n/i18n';

export interface Place {
  readonly photo: Photo;
  readonly name: string;
  readonly country: string;
  readonly flag: FlagCode;
}

const GT = { country: 'Guatemala', flag: 'gt' } as const;
const US = { country: tr('Estados Unidos'), flag: 'us' } as const;
const CA = { country: tr('Canadá'), flag: 'ca' } as const;

/** Lugares que rotan en la landing. Van intercalados por país a propósito. */
export const PLACES = {
  miami: { photo: PHOTOS.miamiBeach, name: 'Miami Beach', ...US },
  tremblant: { photo: PHOTOS.tremblant, name: 'Mont-Tremblant', ...CA },
  antigua: { photo: PHOTOS.antiguaArch, name: 'Antigua', ...GT },
  /** La misma ciudad desde el mirador: con cielo arriba, para poner texto encima. */
  antiguaView: { photo: PHOTOS.antiguaView, name: 'Antigua', ...GT },
  laJolla: { photo: PHOTOS.laJolla, name: 'San Diego', ...US },
  banff: { photo: PHOTOS.banff, name: 'Banff', ...CA },
  quebec: { photo: PHOTOS.quebec, name: tr('Quebec##ciudad'), ...CA },
  atitlan: { photo: PHOTOS.atitlan, name: 'Atitlán', ...GT },
} satisfies Record<string, Place>;
