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
export const BaseRole = Target.the('«Rol de partida»').by((s) => s.getByRole('combobox', { name: 'Rol de partida' }));
export const Permission = (label: string) =>
  Target.the(`permiso «${label}»`).by((s) => s.getByRole('checkbox', { name: label, exact: true }));
/** El texto de la casilla, que es donde se hace clic. */
export const PermissionLabel = (label: string) =>
  Target.the(`etiqueta del permiso «${label}»`).by((s) => s.getByRole('main').getByText(label, { exact: true }));
