import { Target } from '@screenplay';

/** Bloque del tablero semanal: «Mantenimiento en Casa, 10:00 a 12:00, Pendiente». */
export const Block = (propertyName: string, start?: string) =>
  Target.the(`bloque de ${propertyName}`).by((s) => s.getByRole('button', { name: new RegExp(`en ${propertyName}, ${start ?? ''}`) }));

export const Grid = Target.the('tablero de la semana').by((s) => s.getByRole('grid'));

/** Fila del tablero (persona o propiedad) con sus celdas de la semana, en orden. */
export const RowHeader = (text: string) => Target.the('encabezado de fila').by((s) => s.getByRole('rowheader')).withText(text);

/** Columna de la cola del día, por su título. */
export const Lane = (title: string) =>
  Target.the(`columna «${title}»`).by((s) => s.locator('section').filter({ has: s.locator('h2', { hasText: title }) }));

export const QueueCard = (text: string) => Target.the('tarjeta de la cola').by((s) => s.getByRole('listitem')).withText(text);

/** Foto que tomó el colaborador, por su momento: «Antes · Cocina». */
export const EvidencePhoto = (moment: string) => Target.the(`foto «${moment}»`).by((s) => s.getByRole('img', { name: new RegExp(`^${moment} · `) }));

/** Fotos de banco que la web trae de muestra (no son evidencia de nadie). */
export const StockPhotos = Target.the('fotos de muestra').by((s) => s.locator('img[src*="unsplash"]'));
