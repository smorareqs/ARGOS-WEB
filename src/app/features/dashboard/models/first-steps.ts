import { InkToolName } from '../../../shared/atoms/ink-tool/ink-tool.component';
import { PHOTOS, Photo } from '../../../shared/media/photos';
import { tr } from '../../../core/i18n/i18n';

/** Paso de `setup` en `GET /dashboard`: la API solo manda los que la persona puede hacer. */
export type SetupKey = 'property' | 'team' | 'checklist' | 'reservation' | 'brand';

export interface SetupStep {
  readonly key: SetupKey;
  readonly done: boolean;
  readonly optional: boolean;
}

export interface StepLook {
  readonly ink: InkToolName;
  readonly photo: Photo;
  readonly title: string;
  readonly text: string;
  readonly action: string;
  readonly link: string;
  readonly query: Readonly<Record<string, string>>;
}

/** Cada paso abre ya el formulario que lo resuelve. */
export const STEP_LOOK: Record<SetupKey, StepLook> = {
  property: {
    ink: 'house', photo: PHOTOS.whiteVilla,
    title: tr('Agrega tu primera propiedad'),
    text: tr('Con un código y un nombre basta. Las fotos y los accesos van después.'),
    action: tr('Agregar propiedad'), link: '/propiedades', query: { crear: '1' },
  },
  team: {
    ink: 'people', photo: PHOTOS.cleaning,
    title: tr('Invita a tu equipo'),
    text: tr('Cada persona recibe un enlace en su correo y elige su propia contraseña.'),
    action: tr('Invitar a alguien'), link: '/colaboradores', query: { invitar: '1' },
  },
  checklist: {
    ink: 'clipboard', photo: PHOTOS.brightRoom,
    title: tr('Arma tu lista de limpieza'),
    text: tr('Qué revisar en cada cuarto y de qué pedir foto. El equipo la sigue en cada salida.'),
    action: tr('Crear la lista'), link: '/propiedades', query: { seccion: 'checklists', crear: '1' },
  },
  reservation: {
    ink: 'suitcase', photo: PHOTOS.beachPool,
    title: tr('Trae tus reservas'),
    text: tr('Anota la primera a mano o conecta el calendario de Airbnb o Booking.'),
    action: tr('Agregar una reserva'), link: '/reservas', query: { nueva: '1' },
  },
  brand: {
    ink: 'stamp', photo: PHOTOS.lakeRoom,
    title: tr('Pon tu logo'),
    text: tr('Sale en el menú, en los correos y en la app de tus huéspedes.'),
    action: tr('Subir el logo'), link: '/configuracion', query: { tab: 'marca' },
  },
};
