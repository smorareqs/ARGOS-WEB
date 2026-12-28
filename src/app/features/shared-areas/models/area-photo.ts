import { AreaPhoto } from '../services/shared-areas-api.service';
import { PHOTOS, Photo } from '../../../shared/media/photos';

/**
 * Foto de cada tipo de área. La API guarda la clave (`brightRoom` es el salón
 * desde la fase 2); aquí se decide cuál se ve, para no enseñar un dormitorio
 * donde la gente se reúne.
 */
export const AREA_PHOTO: Record<AreaPhoto, Photo> = {
  beachPool: PHOTOS.beachPool,
  brightRoom: PHOTOS.patioHouse,
  lakeRoom: PHOTOS.lakeRoom,
  antiguaArch: PHOTOS.antiguaArch,
};
