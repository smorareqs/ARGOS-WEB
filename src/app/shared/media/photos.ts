import { tr } from '../../core/i18n/i18n';

/**
 * Fotografías del sitio público y del acceso.
 *
 * Mientras ARGOS no tenga sesión de fotos propia se usan fotos con licencia
 * libre servidas desde su origen (sin descargarlas al repo):
 * - Unsplash (Licencia Unsplash: uso comercial libre, sin atribución obligatoria).
 * - Wikimedia Commons (CC BY / CC BY-SA: se acredita al autor; ver `PHOTO_CREDITS`).
 *
 * Antes de producción conviene reemplazarlas por fotos propias de las
 * propiedades de los clientes y servirlas desde nuestro bucket (S3).
 */
export interface Photo {
  readonly src: string;
  readonly srcset: string;
  readonly alt: string;
  /** Nombre corto para créditos. */
  readonly name: string;
  /** `object-position` para encuadrar bien en recortes. */
  readonly position: string;
  readonly credit: string;
  readonly license: string;
  readonly source: string;
}

const UNSPLASH_WIDTHS = [640, 1080, 1600, 2400];
/** Commons solo sirve miniaturas en anchos estándar. */
const COMMONS_WIDTHS = [960, 1280, 1920];

function unsplash(id: string, alt: string, position = '50% 50%'): Photo {
  const url = (w: number) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=78`;
  return {
    src: url(1600),
    srcset: UNSPLASH_WIDTHS.map((w) => `${url(w)} ${w}w`).join(', '),
    alt,
    name: alt,
    position,
    credit: 'Unsplash',
    license: 'Licencia Unsplash',
    source: 'https://unsplash.com/license',
  };
}

function commons(path: string, name: string, alt: string, credit: string, license: string, position = '50% 50%'): Photo {
  const file = path.split('/').pop() as string;
  const url = (w: number) => `https://thumb.wikimedia.org/wikipedia/commons/thumb/${path}/${w}px-${file}`;
  return {
    src: url(1920),
    srcset: COMMONS_WIDTHS.map((w) => `${url(w)} ${w}w`).join(', '),
    alt,
    name,
    position,
    credit,
    license,
    source: `https://commons.wikimedia.org/wiki/File:${file}`,
  };
}

export const PHOTOS = {
  /* Lugares de Guatemala */
  antiguaArch: commons(
    '0/07/Brooding_-_Arco_de_Santa_Catalina%2C_Antigua_Guatemala_2022.jpg',
    'Arco de Santa Catalina',
    tr('Arco de Santa Catalina con el Volcán de Agua al fondo, Antigua Guatemala'),
    'Not So Dusty',
    'CC BY 2.0',
    '50% 40%',
  ),
  antiguaStreet: commons(
    'c/cd/Volcano_Street%2C_Antigua_Guatemala%2C_2022-01-27.jpg',
    'Calle del Arco, Antigua',
    tr('Calle empedrada de Antigua Guatemala vista a través de un arco, con el volcán al fondo'),
    'Not So Dusty',
    'CC BY 2.0',
    '50% 45%',
  ),
  antiguaView: commons(
    '1/17/Cerro_de_la_Cruz%2C_Antigua_Guatemala_04.jpg',
    'Antigua desde el Cerro de la Cruz',
    tr('Antigua Guatemala desde el Cerro de la Cruz, con el Volcán de Agua al fondo'),
    'Simon Burchell',
    'CC BY-SA 4.0',
    '50% 30%',
  ),
  atitlan: commons(
    '6/6a/1_lake_atitlan_panorama_2009.jpg',
    'Lago de Atitlán',
    tr('Lago de Atitlán con sus volcanes al amanecer'),
    'chensiyuan',
    'CC BY-SA 4.0',
    '50% 55%',
  ),

  /* Lugares de Estados Unidos y Canadá */
  miamiBeach: commons(
    'e/ed/Miami_Beach_-_Ocean_Drive_%282023%29.jpg',
    'Ocean Drive, Miami Beach',
    tr('Edificios blancos y palmeras de Ocean Drive, en Miami Beach'),
    'P. Hughes',
    'CC BY 4.0',
    '78% 50%',
  ),
  laJolla: commons(
    '2/24/La_Jolla_coast_%2870324%29.jpg',
    'Costa de La Jolla, San Diego',
    tr('Costa de La Jolla, en San Diego, con el mar en calma'),
    'Rhododendrites',
    'CC BY-SA 4.0',
    '70% 40%',
  ),
  tremblant: commons(
    '1/10/MtTremblant_Village_Dusk.JPG',
    'Mont-Tremblant al anochecer',
    tr('Calle nevada del pueblo de Mont-Tremblant al anochecer'),
    'Jpatokal',
    'CC BY-SA 4.0',
    '60% 50%',
  ),
  quebec: commons(
    '7/7e/Petit_Champlain._Quebec_city_Historic_downtown_3.jpg',
    'Petit-Champlain, Quebec',
    tr('Casas de piedra del barrio Petit-Champlain, en la ciudad de Quebec'),
    'Wilfredo Rodríguez',
    'CC0',
    '50% 45%',
  ),
  banff: commons(
    '5/5f/Cascade_Mountain_Banff_Avenue.jpg',
    'Monte Cascade, Banff',
    tr('Monte Cascade sobre la avenida principal de Banff'),
    'Adam Bishop',
    'CC BY-SA 4.0',
    '50% 45%',
  ),

  /* Propiedades */
  lakeRoom: unsplash('1596394516093-501ba68a0ba6', tr('Habitación con terraza frente al lago y las montañas'), '50% 60%'),
  beachPool: unsplash('1520250497591-112f2f40a3f4', tr('Piscina rodeada de palmeras en una casa de playa')),
  brightRoom: unsplash('1615874959474-d609969a20ed', tr('Dormitorio luminoso con plantas, listo para el siguiente huésped')),
  whiteVilla: unsplash('1564013799919-ab600027ffc6', tr('Casa blanca de dos pisos con piscina y jardín'), '50% 60%'),
  patioHouse: unsplash('1512917774080-9991f1c4c750', tr('Casa moderna de un piso con patio y piscina'), '60% 55%'),

  /* Personas trabajando */
  cleaning: unsplash('1581578731548-c64695cc6952', tr('Integrante del equipo de limpieza limpiando una ventana'), '40% 30%'),
  maintenance: unsplash('1621905251189-08b45d6a269e', tr('Técnico de mantenimiento revisando una instalación eléctrica'), '30% 40%'),
} satisfies Record<string, Photo>;

export type PhotoKey = keyof typeof PHOTOS;

/** Fotos que exigen atribución (Commons), para el pie de página. */
export const PHOTO_CREDITS: readonly Photo[] = Object.values(PHOTOS).filter((p) => p.credit !== 'Unsplash');
