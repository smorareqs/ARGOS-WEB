import { Target } from '@screenplay';
import { Drawer } from '@support';

export const CurrentPlan = Target.the('plan actual').by((s) => s.locator('section').filter({ hasText: 'Plan actual' }));
export const Invoices = Target.the('facturas').by((s) =>
  s.locator('section').filter({ has: s.getByRole('heading', { name: 'Facturas' }) }),
);
export const InvoiceLine = (number: string) =>
  Target.the(`factura ${number}`).by((s) => s.getByRole('listitem').filter({ hasText: number }));
export const Banner = Target.the('aviso de facturación').by((s) => s.locator('app-billing-banner').getByRole('status'));
export const PlanPicker = Drawer('Cambiar de plan');
export const PlanCard = (name: string) =>
  Target.the(`plan ${name}`).by((s) => s.getByRole('dialog', { name: 'Cambiar de plan' }).getByRole('button', { name: new RegExp(`^\\s*${name}`) }));
export const PdfButton = Target.the('botón del PDF').by((s) => s.getByRole('button', { name: 'Descargar la factura en PDF' }));
export const NewKey = Target.the('clave recién creada').by((s) => s.getByRole('status').filter({ hasText: 'Copia ahora' }));
export const NewKeyValue = Target.the('la clave completa').by((s) =>
  s.getByRole('status').filter({ hasText: 'Copia ahora' }).locator('code'),
);
export const KeyLine = (name: string) => Target.the(`clave «${name}»`).by((s) => s.getByRole('listitem').filter({ hasText: name }));
