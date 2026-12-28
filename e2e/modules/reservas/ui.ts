import { Target } from '@screenplay';

const Panel = (name: string) => Target.the(`panel «${name}»`).by((s) => s.getByRole('dialog', { name, exact: true }));

export const BookingDrawer = Panel('Reserva');
export const NewBookingDrawer = Panel('Nueva reserva');
export const EditBookingDrawer = Target.the('formulario de edición').by((s) => s.getByRole('dialog', { name: /^(Editar reserva|Nueva reserva)$/ }));
export const GuestDrawer = Panel('Huésped');
export const ChannelDrawer = Panel('Canal');
export const FeedDrawer = Panel('Calendario conectado');

export const Combo = (name: string) => Target.the(`selector «${name}»`).by((s) => s.getByRole('combobox', { name, exact: true }));
export const Choice = (name: string | RegExp) => Target.the(`opción «${name}»`).by((s) => s.getByRole('radio', { name, exact: typeof name === 'string' }));
export const SearchBox = (name: string) => Target.the(`buscador «${name}»`).by((s) => s.getByRole('searchbox', { name, exact: true }));
export const Box = (name: string) => Target.the(`campo «${name}»`).by((s) => s.getByRole('textbox', { name, exact: true }));
export const Cell = (text: string) => Target.the(`fila «${text}»`).by((s) => s.getByRole('row').filter({ hasText: text }));
export const Result = (text: string) => Target.the(`resultado «${text}»`).by((s) => s.getByRole('button').filter({ hasText: text }));

/** La barra de una estancia en el calendario de ocupación. */
export const Bar = (guest: string) => Target.the(`estancia de ${guest} en el calendario`).by((s) => s.getByRole('button', { name: new RegExp(`^${guest}, `) }));

export const FileInput = (label: RegExp) => Target.the(`archivo «${label.source}»`).by((s) => s.getByLabel(label));

export const Card = (name: string) => Target.the(`tarjeta del canal «${name}»`).by((s) => s.getByRole('article').filter({ has: s.getByRole('heading', { name, exact: true }) }));
