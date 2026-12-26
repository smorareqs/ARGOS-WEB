import { Target } from '@screenplay';

/** La campana de arriba; su nombre dice si hay algo sin leer. */
export const Bell = Target.the('campana').by((s) => s.getByRole('button', { name: /^Notificaciones(, hay nuevas)?$/ }));
export const BellWithNews = Target.the('campana con avisos nuevos').by((s) =>
  s.getByRole('button', { name: 'Notificaciones, hay nuevas' }),
);
export const Tray = Target.the('bandeja de avisos').by((s) => s.getByRole('dialog', { name: 'Notificaciones' }));
export const Notice = (text: string | RegExp) =>
  Target.the(`aviso «${text}»`).by((s) =>
    s.getByRole('dialog', { name: 'Notificaciones' }).getByRole('listitem').filter({ hasText: text }),
  );
/** El punto de «sin leer» solo tiene aria-label en un `span` sin rol. */
export const UnreadMarks = Target.the('puntos de sin leer').by((s) =>
  s.getByRole('dialog', { name: 'Notificaciones' }).getByLabel('Sin leer'),
);
export const Group = (name: 'Sin leer' | 'Antes') =>
  Target.the(`grupo «${name}»`).by((s) => s.getByRole('dialog', { name: 'Notificaciones' }).getByRole('heading', { name }));
export const TaskSheet = Target.the('ficha de tarea').by((s) => s.getByRole('dialog', { name: 'Ficha de tarea' }));
export const TicketSheet = Target.the('ficha de la incidencia').by((s) => s.getByRole('dialog', { name: 'Incidencia' }));
