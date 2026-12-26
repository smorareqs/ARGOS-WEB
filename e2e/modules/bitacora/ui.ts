import { Target } from '@screenplay';
import { Button, Option } from '@support';

export const Entry = (text: string | RegExp) =>
  Target.the('registro').by((s) => s.getByRole('listitem')).withText(text);
export const EntryHeader = Target.the('renglón del registro').by((s) => s.getByRole('button').first());
export const Search = Target.the('búsqueda en la bitácora').by((s) => s.getByRole('searchbox', { name: 'Buscar en la bitácora' }));
export const Person = Target.the('filtro de persona').by((s) => s.getByRole('combobox', { name: 'Persona' }));
export const From = Target.the('fecha «desde»').by((s) => s.getByRole('textbox', { name: 'Desde' }).or(s.getByLabel('Desde', { exact: true })));
export const To = Target.the('fecha «hasta»').by((s) => s.getByRole('textbox', { name: 'Hasta' }).or(s.getByLabel('Hasta', { exact: true })));
export const Entity = (label: string) =>
  Option(label).inside(Target.the('filtro de entidad').by((s) => s.getByRole('radiogroup', { name: 'Entidad' })));
export const ExportCsv = Button('Exportar CSV');
export const Main = Target.the('la página').by((s) => s.getByRole('main'));
