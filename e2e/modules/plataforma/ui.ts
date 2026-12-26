import { Target } from '@screenplay';
import { Drawer } from '@support';

export const CompanyCard = (name: string) =>
  Target.the(`tarjeta de ${name}`).by((s) => s.getByRole('article').filter({ hasText: name }));
export const CompanySearch = Target.the('buscador de empresas').by((s) => s.getByRole('searchbox', { name: 'Buscar empresa' }).or(s.getByRole('textbox', { name: 'Buscar empresa' })));
export const NewCompanyPanel = Drawer('Nueva empresa');
export const EditCompanyPanel = Drawer('Editar empresa');
/** Se marca haciendo clic en su nombre: la casilla nativa está oculta. */
export const Option_ = (label: string) => Target.the(`módulo «${label}»`).by((s) => s.getByRole('dialog').getByText(label, { exact: true }));
export const Checkbox = (label: string) =>
  Target.the(`casilla «${label}»`).by((s) => s.getByRole('dialog').getByRole('checkbox', { name: new RegExp(`^\\s*${label}`) }));
export const MenuLink = (label: string) =>
  Target.the(`enlace «${label}» del menú`).by((s) => s.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: new RegExp(`^\\s*${label}`) }));

export const PlanCard = (name: string) => Target.the(`plan ${name}`).by((s) => s.getByRole('button', { name: new RegExp(name) }));
export const NewPlanPanel = Drawer('Nuevo plan');
export const EditPlanPanel = Drawer('Editar plan');

export const TrialPanel = Drawer('Dar prueba');
export const InvoicesPanel = Drawer('Facturas');

export const AuditEntries = Target.the('registros de la bitácora').by((s) => s.getByRole('main').getByRole('list').last().getByRole('listitem'));
export const AuditCompany = Target.the('filtro de empresa').by((s) => s.getByRole('combobox', { name: 'Empresa' }));
export const TrialPlan = Target.the('plan de la prueba').by((s) => s.getByRole('combobox', { name: 'Plan de la prueba' }));
