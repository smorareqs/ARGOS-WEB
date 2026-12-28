import { Target } from '@screenplay';

export const BookDrawer = Target.the('panel «Reservar área»').by((s) => s.getByRole('dialog', { name: 'Reservar área', exact: true }));
export const EditDrawer = Target.the('panel «Editar área»').by((s) => s.getByRole('dialog', { name: 'Editar área', exact: true }));
export const NewAreaDrawer = Target.the('panel «Nueva área común»').by((s) => s.getByRole('dialog', { name: 'Nueva área común', exact: true }));

export const Combo = (name: string) => Target.the(`selector «${name}»`).by((s) => s.getByRole('combobox', { name, exact: true }));
export const AreaCard = (name: string) => Target.the(`tarjeta «${name}»`).by((s) => s.getByRole('article').filter({ has: s.getByRole('heading', { name, exact: true }) }));
export const DayChip = (label: RegExp) => Target.the(`día ${label.source}`).by((s) => s.getByRole('radio', { name: label }));
export const Slot = (area: string, hour: number) => Target.the(`hora ${hour}:00 de ${area}`).by((s) => s.getByRole('button', { name: `Reservar ${area} a las ${hour}:00`, exact: true }));
export const CancelBooking = (guest: string) => Target.the(`cancelar la reserva de ${guest}`).by((s) => s.getByRole('button', { name: `Cancelar reserva de ${guest}`, exact: true }));
export const PageText = Target.the('la pantalla').by((s) => s.getByRole('main'));
