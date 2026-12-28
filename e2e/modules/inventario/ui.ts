import { Target } from '@screenplay';
import { Button } from '@support';

/** «Agregar artículo» en el arranque; «Nuevo artículo» cuando ya hay lista. */
export const NewItem = Button(/^\s*(Nuevo|Agregar) artículo\s*$/);

/** Ficha de arriba (Bajo mínimo, Diferencias, Solicitudes, En manos del equipo). */
export const Tile = (label: string) =>
  Target.the(`ficha «${label}»`).by((s) => s.locator('app-stat-tile').filter({ hasText: label }));

export const ItemLine = (name: string) => Target.the('artículo').by((s) => s.getByRole('listitem')).withText(name);

export const Card = (text: string) => Target.the('tarjeta').by((s) => s.getByRole('article')).withText(text);

export const PersonCard = (name: string) => Target.the('persona con custodia').by((s) => s.getByRole('button')).withText(name);

export const CustodyLine = (name: string) => Target.the('artículo en custodia').by((s) => s.getByRole('listitem')).withText(name);

export const SearchBox = Target.the('buscador de artículos').by((s) => s.getByRole('searchbox', { name: 'Buscar artículos' }));
