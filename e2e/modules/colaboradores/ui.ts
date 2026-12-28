import { Target } from '@screenplay';
import { Drawer } from '@support';

export const InvitePanel = Drawer('Invitar a alguien');
export const MemberPanel = Drawer('Detalle de colaborador');

/** Arriba cuando ya hay equipo; en el centro de la pantalla cuando es la primera persona. */
export const InviteButton = Target.the('botón «Invitar»').by((s) => s.getByRole('main').getByRole('button', { name: /^\s*Invitar( a alguien)?\s*$/ }).first());
export const SearchBox = Target.the('buscador de colaboradores').by((s) => s.getByRole('searchbox', { name: 'Buscar colaboradores' }));

/** Casilla de la franja de roles. */
export const RoleTile = (role: string) =>
  Target.the(`rol «${role}» en la franja`).by((s) =>
    s.getByRole('group', { name: 'Filtrar por rol' }).getByRole('button', { name: new RegExp(`^\\s*\\d+\\s*${role}\\s*$`) }),
  );

/** Tarjeta de rol en un selector (su nombre incluye la descripción). */
export const RoleOption = (role: string) =>
  Target.the(`rol «${role}»`).by((s) => s.getByRole('radio', { name: new RegExp(`^\\s*${role}\\b`) }));

export const RowActions = (name: string) =>
  Target.the(`acciones de ${name}`).by((s) => s.getByRole('button', { name: `Acciones para ${name}`, exact: true }));

/** Tarjeta de una invitación pendiente. */
export const InvitationCard = (email: string) =>
  Target.the(`invitación de ${email}`).by((s) =>
    s.getByRole('article', { name: `Invitación para ${email}` }),
  );

export const PageBody = Target.the('contenido de la página').by((s) => s.getByRole('main'));
/** La cabecera de la ficha, con sus cifras y su estado. */
export const ProfileHeader = Target.the('cabecera de la ficha').by((s) => s.locator('app-page-header'));

export const TimeField = (day: string, edge: 'inicio' | 'fin', block = 1) =>
  Target.the(`${day}, ${edge} del bloque ${block}`).by((s) => s.getByLabel(`${day} ${edge} del bloque ${block}`, { exact: true }));

/** Renglón de un día en el horario. */
export const DayRow = (day: string) =>
  Target.the(`el ${day}`).by((s) => s.getByRole('listitem').filter({ has: s.getByText(day, { exact: true }) }));

export const PickerOption = (text: string) =>
  Target.the(`«${text}» en el selector`).by((s) => s.getByRole('option').filter({ hasText: text }).getByRole('button'));

export const AssignedProperty = (code: string) =>
  Target.the(`propiedad ${code} asignada`).by((s) => s.getByRole('main').getByRole('link').filter({ hasText: code }));
