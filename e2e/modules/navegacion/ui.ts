import { expect } from '@playwright/test';
import { Expectation, Target } from '@screenplay';
import { Button } from '@support';

export const MenuButton = Button('Abrir menú');
export const MainNav = Target.the('menú principal').by((s) => s.getByRole('navigation', { name: 'Navegación principal' }));
/** Una sección puede llevar su contador después del nombre («Sugerencias 3»). */
const withCounter = (name: string) => new RegExp(`^\\s*${name}\\s*\\d*\\s*$`);
export const NavLinks = Target.the('secciones del menú').by((s) => s.getByRole('link')).inside(MainNav);
export const NavLink = (name: string) =>
  Target.the(`sección «${name}»`).by((s) => s.getByRole('link', { name: withCounter(name) })).inside(MainNav);
export const PageTitle = Target.the('título de la página').by((s) => s.getByRole('heading', { level: 1 }));
/** El estado de error de una pantalla («No pudimos cargar…»). */
export const LoadError = Target.the('aviso de que no cargó').by((s) => s.getByRole('heading', { name: /^No (pudimos|se pudo)/ }));
export const Notifications = Button(/^Notificaciones/);
export const NotificationTray = Target.the('bandeja de avisos').by((s) => s.getByRole('dialog', { name: 'Notificaciones' }));
export const GlobalSearch = Target.the('búsqueda global').by((s) => s.getByRole('combobox', { name: 'Buscar propiedad, colaborador…' }));
export const SearchResult = (text: string) =>
  Target.the(`resultado «${text}»`).by((s) =>
    s.getByRole('option', { name: new RegExp(text) }).or(s.getByRole('main').getByText(text)).first(),
  );

export const readsExactly = (labels: readonly string[]): Expectation => ({
  description: `son, en orden: ${labels.join(', ')}`,
  check: (l) => expect(l).toHaveText(labels.map(withCounter)),
});
