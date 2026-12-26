import { Target } from '@screenplay';
import { Drawer } from '@support';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const CreatePanel = Drawer('Nueva propiedad');
export const EditPanel = Drawer('Editar propiedad');
export const SummaryPanel = Drawer('Detalle de propiedad');
export const BuildingPanel = Drawer(/^(Nuevo|Editar) edificio$/);
export const TemplatePanel = Drawer(/^(Nueva|Editar) plantilla$/);

export const SearchBox = Target.the('buscador de propiedades').by((s) => s.getByRole('searchbox', { name: 'Buscar propiedades' }));
export const BuildingFilter = Target.the('filtro de edificio').by((s) => s.getByRole('combobox', { name: 'Edificio' }));

/** Bloque de un edificio (o de las casas sueltas) en la vista por edificio. */
export const BuildingGroup = (name: string) =>
  Target.the(`edificio «${name}»`).by((s) => s.getByRole('region', { name, exact: true }));
/** Casilla de una unidad en la vista por edificio. */
export const UnitTile = (code: string) =>
  Target.the(`unidad ${code}`).by((s) => s.getByRole('button', { name: new RegExp(`, ${escape(code)}(,|$)`) }));
/** Tarjeta de la vista de fotos. */
export const PropertyCard = (name: string) =>
  Target.the(`tarjeta «${name}»`).by((s) => s.getByRole('button', { name: new RegExp(`^${escape(name)}, `) }));

/** Renglón «dato: valor» de la ficha. */
export const Datum = (label: string) =>
  Target.the(`dato «${label}»`).by((s) => s.locator('dl > div').filter({ hasText: new RegExp(`^\\s*${escape(label)}`) }));

export const PageBody = Target.the('contenido de la página').by((s) => s.getByRole('main'));
export const ActionsMenu = Target.the('botón «Más acciones»').by((s) => s.getByRole('button', { name: 'Más acciones' }));
export const OtherPropertySelect = Target.the('selector «Ir a otra propiedad»').by((s) =>
  s.getByRole('combobox', { name: 'Ir a otra propiedad' }),
);
export const TemplateSelect = Target.the('plantilla de la propiedad').by((s) =>
  s.getByRole('combobox', { name: 'Plantilla de checklist' }),
);
export const AccessText = Target.the('campo «Información de acceso»').by((s) =>
  s.getByRole('textbox', { name: 'Información de acceso' }),
);
/** Columna «Quién lo consultó». */
export const AccessLog = Target.the('quién lo consultó').by((s) =>
  s.getByRole('complementary').filter({ hasText: 'Quién lo consultó' }),
);
export const History = Target.the('historial').by((s) => s.getByRole('main').getByRole('list').last());

/** Persona en un selector (asignados, propietarios). */
export const PickerOption = (name: string) =>
  Target.the(`«${name}» en el selector`).by((s) => s.getByRole('option').filter({ hasText: name }).getByRole('button'));
export const PeopleNow = (title: 'Asignados ahora' | 'Propietarios ahora') =>
  Target.the(`lista «${title}»`).by((s) => s.locator('section').filter({ has: s.locator(`h2:text-is("${title}")`) }));

/** La foto de portada (sin texto alternativo: es decorativa). */
export const CoverPhoto = Target.the('foto de portada').by((s) => s.getByRole('main').locator('app-page-header app-property-cover img'));

/** Tarjeta de una plantilla de checklist. */
export const TemplateCard = (name: string) =>
  Target.the(`plantilla «${name}»`).by((s) => s.getByRole('article').filter({ has: s.locator(`span:text-is("${name}")`) }));
export const SectionName = (n: number) =>
  Target.the(`nombre de la sección ${n}`).by((s) => s.getByRole('textbox', { name: `Sección ${n}`, exact: true }));
export const Point = (n: number, section: string) =>
  Target.the(`punto ${n} de ${section}`).by((s) => s.getByRole('textbox', { name: `Punto ${n} de ${section}`, exact: true }));
