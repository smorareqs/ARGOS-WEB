import { Target } from '@screenplay';

/** Panel lateral por su nombre exacto: «Incidencia» no es «Reportar incidencia». */
const Drawer = (name: string) => Target.the(`panel «${name}»`).by((s) => s.getByRole('dialog', { name, exact: true }));

/** Panel lateral de una incidencia. */
export const TicketDrawer = Drawer('Incidencia');
export const ReportDrawer = Drawer('Reportar incidencia');
export const AssetDrawer = Drawer('Activo');
export const PlanDrawer = Drawer('Preventivo');
export const VendorDrawer = Drawer('Proveedor');
export const ScheduleDrawer = Drawer('Programar incidencia');

/** Columna del tablero por su nombre (Nuevas, Asignadas, En curso, Resueltas). */
export const Column = (name: string) => Target.the(`columna «${name}»`).by((s) => s.getByRole('region', { name, exact: true }));

/** Tarjeta, fila o elemento que se puede abrir y contiene ese texto. */
export const Card = (text: string) => Target.the(`tarjeta «${text}»`).by((s) => s.getByRole('button').filter({ hasText: text }));

/** Renglón de las listas (tabla de incidencias, activos, cronograma). */
export const Item = (text: string) => Target.the(`renglón «${text}»`).by((s) => s.getByRole('listitem').filter({ hasText: text }));

export const Combo = (name: string) => Target.the(`selector «${name}»`).by((s) => s.getByRole('combobox', { name, exact: true }));

export const SearchTickets = Target.the('buscador de incidencias').by((s) => s.getByRole('searchbox', { name: 'Buscar incidencias' }));

export const Choice = (name: string) => Target.the(`opción «${name}»`).by((s) => s.getByRole('radio', { name, exact: true }));

export const Checkbox = (name: string | RegExp) => Target.the(`casilla «${name}»`).by((s) => s.getByRole('checkbox', { name }));

/** El input de archivo dentro del recuadro «Agregar» de las fotos. */
export const PhotoInput = Target.the('selector de fotos').by((s) => s.getByLabel('Agregar fotos', { exact: true }));

export const DocumentInput = Target.the('selector de documento').by((s) => s.getByLabel(/^\s*(Adjuntar|Subiendo…)\s*$/));

export const ResolveSection = Target.the('formulario para resolver').by((s) => s.getByRole('region', { name: 'Resolver la incidencia' }));

export const ScheduleTray = Target.the('bandeja «Sin programar»').by((s) => s.getByRole('complementary'));
