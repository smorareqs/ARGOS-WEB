import { Target } from '@screenplay';
import { Button, Drawer } from '@support';

/** El botón que flota en la esquina. */
export const SuggestionsButton = Button('Sugerencias').first();
/** La hoja donde se escribe; puede convivir con otro panel abierto. */
export const Sheet = Drawer('Sugerencias');
export const Screenshot = Target.the('captura').by((s) => s.getByRole('img', { name: 'Captura de la pantalla donde estás' }));

/* ── Consola de ARGOS ── */
export const Inbox = Target.the('lista de sugerencias').by((s) => s.getByRole('region', { name: 'Lista de sugerencias' }));
export const InboxRow = (title: string) => Target.the(`sugerencia «${title}»`).by((s) => s.getByRole('button').filter({ hasText: title })).inside(Inbox);
export const Opened = Target.the('sugerencia abierta').by((s) => s.getByRole('region', { name: 'Sugerencia abierta' }));
export const ReceivedShot = Target.the('captura recibida').by((s) => s.getByRole('img', { name: /^Lo que tenía en pantalla/ })).inside(Opened);
export const Steps = Target.the('lo que pasó antes').by((s) => s.getByRole('list')).inside(Opened);
