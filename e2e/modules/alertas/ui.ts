import { Target } from '@screenplay';
import { Button, Option } from '@support';

export const AlertCard = (text: string) => Target.the('alerta').by((s) => s.getByRole('article')).withText(text);
export const Alerts = Target.the('alertas de la lista').by((s) => s.getByRole('article'));
export const Acknowledge = Button('Yo la atiendo');
export const Resolve = Button('Resolver');
export const View = Button('Ver');
export const TypeCard = (label: string) => Button(new RegExp(`^\\s*\\d+\\s*${label}\\s*$`));
const group = (name: string) => Target.the(`filtro ${name}`).by((s) => s.getByRole('radiogroup', { name }));
export const Severity = (label: string) => Option(label).inside(group('Severidad'));
export const Status = (label: string) => Option(label).inside(group('Estado'));
export const Summary = Target.the('resumen').by((s) => s.getByRole('list', { name: 'Resumen' }));
export const AssetDrawer = Target.the('ficha abierta').by((s) => s.getByRole('dialog'));
