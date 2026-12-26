import { Target } from '@screenplay';
import { Drawer } from '@support';

/** Columna izquierda: las conversaciones. */
export const ConversationList = Target.the('lista de conversaciones').by((s) => s.getByRole('complementary').first());

export const Conversation = (title: string) =>
  Target.the(`conversación «${title}»`).by((s) => s.getByRole('complementary').first().getByRole('listitem').filter({ hasText: title }));

export const OpenConversation = (title: string) =>
  Target.the(`botón de la conversación «${title}»`).by((s) =>
    s.getByRole('complementary').first().getByRole('listitem').filter({ hasText: title }).getByRole('button'),
  );

/** La conversación abierta. No tiene nombre accesible: se reconoce por su caja de texto. */
export const Thread = Target.the('conversación abierta').by((s) =>
  s.locator('section').filter({ has: s.getByRole('textbox', { name: 'Mensaje' }) }),
);

/** Lo que hay a la derecha: la reserva o los participantes. */
export const ContextPanel = Target.the('panel de la derecha').by((s) => s.getByRole('complementary').nth(1));

export const Composer = Target.the('caja de mensaje').by((s) => s.getByRole('textbox', { name: 'Mensaje' }));
export const FilePicker = Target.the('selector de fotos').by((s) => s.locator('input[type="file"]'));
export const PendingFiles = Target.the('adjuntos por enviar').by((s) => s.getByRole('list', { name: 'Adjuntos por enviar' }));
export const SearchBox = Target.the('buscador de conversaciones').by((s) => s.getByRole('textbox', { name: 'Buscar conversación' }));
export const Photos = Target.the('fotos de la conversación').by((s) => s.getByRole('button', { name: /^Ver foto/ }));
export const PhotoViewer = Target.the('visor de fotos').by((s) => s.getByRole('dialog', { name: 'Foto' }));

export const NewConversationPanel = Drawer('Nueva conversación');
/** Se marca haciendo clic en el renglón: la casilla nativa está oculta bajo su dibujo. */
export const Person = (name: string) => Target.the(`renglón de ${name}`).by((s) => s.getByText(new RegExp(name)));
export const GroupName = Target.the('nombre del grupo').by((s) => s.getByRole('textbox', { name: 'Nombre del grupo' }));

export const QuickRepliesPanel = Drawer('Respuestas rápidas');
export const QuickReply = (text: string) =>
  Target.the(`respuesta rápida «${text}»`).by((s) => s.getByRole('button', { name: text, exact: true }));
export const NewReply = Target.the('nueva respuesta').by((s) => s.getByRole('textbox', { name: 'Nueva respuesta' }));
/** Todos los botones se llaman «Quitar»: hay que ubicar primero su renglón. */
export const RemoveReply = (text: string) =>
  Target.the(`quitar la respuesta «${text}»`).by((s) =>
    s.getByRole('dialog').getByRole('listitem').filter({ hasText: text }).getByRole('button', { name: 'Quitar' }),
  );
export const ChatNavLink = Target.the('enlace «Chat» del menú').by((s) => s.getByRole('link', { name: /^Chat/ }));
export const MenuHome = Target.the('enlace «Inicio» del menú').by((s) =>
  s.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: /^Inicio/ }),
);
