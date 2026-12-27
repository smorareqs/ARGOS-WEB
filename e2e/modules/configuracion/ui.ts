import { Target } from '@screenplay';
import { Drawer } from '@support';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const Section = (name: string) =>
  Target.the(`sección «${name}»`).by((s) => s.getByRole('region', { name, exact: true }));
export const PageHeader = Target.the('cabecera').by((s) => s.locator('app-page-header'));
export const PageBody = Target.the('contenido de la página').by((s) => s.getByRole('main'));

export const MenuButton = Target.the('botón «Abrir menú»').by((s) => s.getByRole('button', { name: 'Abrir menú' }));
export const Navigation = Target.the('menú principal').by((s) => s.getByRole('navigation', { name: 'Navegación principal' }));
export const NavLink = (name: string) =>
  Target.the(`sección «${name}» del menú`).by((s) =>
    s.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name, exact: true }),
  );
/** El enlace de la marca en la barra: dice de quién es el panel. */
export const BrandLink = (name: string) =>
  Target.the(`marca «${name}» en la barra`).by((s) => s.getByRole('link', { name: `${name} · Inicio`, exact: true }));

export const MessageBox = Target.the('campo «Mensaje al huésped»').by((s) =>
  s.getByRole('textbox', { name: 'Mensaje al huésped' }),
);

export const ColorCode = (label: string) =>
  Target.the(`código de color «${label}»`).by((s) => s.getByRole('textbox', { name: `Código de color: ${label}` }));
export const LogoInput = (label: string) =>
  Target.the(`selector de archivo «${label}»`).by((s) => s.getByLabel(label, { exact: true }));

/** Rol en la lista de la izquierda (lleva además cuántas personas lo tienen). */
export const RoleInList = (name: string) =>
  Target.the(`rol «${name}» en la lista`).by((s) =>
    s.getByRole('navigation', { name: 'Roles', exact: true }).getByRole('button', { name: new RegExp(`^\\s*${escape(name)}(\\s+\\d+ personas?|\\s+\\d+)?\\s*$`) }),
  );
export const NewRolePanel = Drawer('Nuevo rol');
/** Rol del que se copian los permisos: se toca su ficha. */
export const BaseRole = (name: string) =>
  Target.the(`rol de partida «${name}»`).by((s) =>
    s.getByRole('dialog').getByRole('radiogroup', { name: 'Rol de partida' }).getByText(name, { exact: true }),
  );
/** Un módulo del tablero de acceso; su nombre lleva también cuánto puede el rol ahí. */
export const ModuleOfTheRole = (name: string) =>
  Target.the(`módulo «${name}» del tablero`).by((s) =>
    s.getByRole('list', { name: 'Acceso por módulo' }).getByRole('button', { name: new RegExp(`^\\s*${escape(name)}\\s*(Todo|Sin acceso|\\d+ de \\d+)\\s*$`) }),
  );
export const AccessPreset = (label: string) =>
  Target.the(`acceso «${label}»`).by((s) => s.getByRole('radiogroup', { name: /^Acceso a / }).getByRole('radio', { name: label, exact: true }));
/** Lo que el rol puede hacer en el módulo abierto, al leerlo. */
export const Abilities = Target.the('lo que puede hacer').by((s) => s.getByRole('list', { name: 'Puede', exact: true }));
export const Permission = (label: string) =>
  Target.the(`permiso «${label}»`).by((s) => s.getByRole('checkbox', { name: label, exact: true }));
/** Todas las propiedades de la empresa o solo las suyas: se toca su ficha. */
export const ScopeTile = (label: string) =>
  Target.the(`alcance «${label}»`).by((s) => s.getByRole('radiogroup', { name: '¿Qué propiedades ve?' }).getByText(label));
/** Barra de abajo que cuenta lo que cambió; solo está si hay algo sin guardar. */
export const SaveBar = Target.the('barra de cambios').by((s) => s.locator('app-role-save-bar'));
export const PeoplePanel = Drawer('Personas con este rol');
/** Dentro del panel: quiénes tienen el rol, o a quiénes se les puede dar. */
export const PeopleList = (name: 'Lo tienen' | 'Dárselo a alguien más') =>
  Target.the(`lista «${name}»`).by((s) => s.getByRole('dialog').getByRole('list', { name, exact: true }));
export const RoleOf = (person: string) =>
  Target.the(`rol de «${person}»`).by((s) => s.getByRole('dialog').getByRole('combobox', { name: `Rol de ${person}` }));
/** El texto de la ficha, que es donde se hace clic. */
export const PermissionLabel = (label: string) =>
  Target.the(`etiqueta del permiso «${label}»`).by((s) => s.getByRole('main').getByText(label, { exact: true }));
