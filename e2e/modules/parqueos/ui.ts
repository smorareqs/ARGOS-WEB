import { Target } from '@screenplay';

export const SpaceDrawer = Target.the('panel «Espacio»').by((s) => s.getByRole('dialog', { name: 'Espacio', exact: true }));
export const AssignDrawer = Target.the('panel «Asignar espacio»').by((s) => s.getByRole('dialog', { name: 'Asignar espacio', exact: true }));

export const AddDrawer = Target.the('panel «Agregar espacios»').by((s) => s.getByRole('dialog', { name: 'Agregar espacios', exact: true }));

export const Combo = (name: string) => Target.the(`selector «${name}»`).by((s) => s.getByRole('combobox', { name, exact: true }));

/** La plaza en el plano: «A-01, libre», «A-01, bloqueado» o «A-01, ocupado por …». */
export const Spot = (label: string) => Target.the(`plaza «${label}»`).by((s) => s.getByRole('button', { name: label, exact: true }));
