import { Target } from '@screenplay';
import { Button, Link, Option } from '@support';

export const Greeting = Target.the('saludo').by((s) => s.getByRole('heading', { level: 1, name: /^(Buenos días|Buenas tardes|Buenas noches), / }));
const region = (name: string | RegExp) =>
  Target.the(`sección «${name}»`).by((s) => s.getByRole('region', { name, exact: typeof name === 'string' }));

/** Los primeros pasos de una empresa que empieza. */
export const Guide = Target.the('guía de primeros pasos').by((s) => s.locator('app-first-steps'));
export const Today = region('Hoy');
export const Pending = region(/^Pendiente/);
export const PendingTitle = Target.the('título de lo pendiente').by((s) => s.getByRole('heading', { name: /^Pendiente/ }));
export const Places = region('Tus propiedades hoy');
export const Activity = region('Actividad');
export const Upcoming = region('Próximos mantenimientos');

export const Figure = (name: string | RegExp) => Link(name).inside(Today);
export const AcknowledgeButton = (title: string) => Button(`Yo la atiendo: ${title}`);
export const PlaceUnit = (property: string) => Button(new RegExp(`^${property}, `));
export const ViewAsMap = Option('Mapa');
export const ReportIncident = Button('Reportar incidencia');
export const NewTask = Button('Nueva tarea');
export const AnyDialog = Target.the('formulario abierto').by((s) => s.getByRole('dialog'));
/** El mapa dibujado (sin clave de Google, el de la región). */
export const RegionMap = Target.the('mapa de propiedades').by((s) => s.getByRole('group', { name: 'Filtrar por estado' })).inside(Places);
export const MapArea = Target.the('mapa').by((s) => s.locator('app-properties-map'));
