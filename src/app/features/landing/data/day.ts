import { PHOTOS, Photo } from '../../../shared/media/photos';
import { tr } from '../../../core/i18n/i18n';

export interface DayStep {
  readonly time: string;
  readonly title: string;
  readonly text: string;
  readonly who: string;
  readonly initials: string;
  readonly role: string;
  readonly photo: Photo;
  /** Captura de la app (`public/images/producto/app-*.webp`). */
  readonly shot: string;
  readonly alt: string;
  /** La cabecera de esa pantalla es oscura: la barra de estado va en blanco. */
  readonly light?: boolean;
}

/**
 * El sábado 26 de diciembre en Casa del Arco (ANT-02), de la salida de un
 * huésped a la llegada de la siguiente. Horas, nombres y datos son los mismos
 * de las capturas de la app y del panel: si cambia uno, cambian todos.
 */
export const DAY: readonly DayStep[] = [
  {
    time: '11:00',
    title: tr('Sale el huésped'),
    text: tr('Ana abre la app y ya sabe a qué casa ir, cómo entrar y a qué hora tiene que estar lista.'),
    who: 'Ana López',
    initials: 'AL',
    role: tr('Limpieza##módulo'),
    photo: PHOTOS.antiguaStreet,
    shot: 'app-detalle',
    alt: tr('La tarea de Ana en la app: dirección, códigos de acceso y la reserva que acaba de salir.'),
    light: true,
  },
  {
    time: '11:40',
    title: tr('La limpieza avanza punto por punto'),
    text: tr('Cada área tiene su lista y pide foto donde hace falta. Si en la casa no hay señal, la app guarda todo y lo envía después.'),
    who: 'Ana López',
    initials: 'AL',
    role: tr('Limpieza##módulo'),
    photo: PHOTOS.cleaning,
    shot: 'app-limpieza',
    alt: tr('La app de ARGOS durante una limpieza: 5 de 14 puntos hechos y la foto que falta en el baño.'),
  },
  {
    time: '12:30',
    title: tr('Algo no funciona'),
    text: tr('Ana reportó el aire acondicionado con una foto. A Luis le llegó con la casa, la urgencia y la hora de llegada, y ya lo está arreglando.'),
    who: 'Luis Pérez',
    initials: 'LP',
    role: tr('Mantenimiento'),
    photo: PHOTOS.maintenance,
    shot: 'app-incidencia',
    alt: tr('La incidencia en la app de Luis: el aire no enfría, con la foto que tomó Ana.'),
    light: true,
  },
  {
    time: '14:05',
    title: tr('Lista, y con pruebas'),
    text: tr('Para cerrar, la app pide la lista completa, las fotos, la ubicación y los insumos que se usaron. Todo queda guardado.'),
    who: 'Ana López',
    initials: 'AL',
    role: tr('Limpieza##módulo'),
    photo: PHOTOS.brightRoom,
    shot: 'app-cierre',
    alt: tr('Antes de cerrar, la app confirma la lista, las fotos, la ubicación y los insumos.'),
  },
  {
    time: '15:00',
    title: tr('Llega Lucía'),
    text: tr('En su teléfono tiene cómo entrar, las instrucciones de la casa y un chat con tu equipo.'),
    who: 'Lucía Morales',
    initials: 'LM',
    role: tr('Huésped'),
    photo: PHOTOS.antiguaArch,
    shot: 'app-huesped',
    alt: tr('La app de Lucía: las fechas de su estancia, las instrucciones de acceso y el chat.'),
  },
];
