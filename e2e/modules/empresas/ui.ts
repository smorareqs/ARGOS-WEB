import { Target } from '@screenplay';
import { Drawer, MenuItem } from '@support';

/** El selector de la barra, con una empresa o con varias. */
export const CompanyMenu = Target.the('selector de empresa').by((s) =>
  s.getByRole('banner').getByRole('button', { name: /^(Tus empresas|Cambiar de empresa)$/ }),
);
export const AddCompany = MenuItem(/Agregar empresa/);
export const AddCompanyPanel = Drawer('Agregar empresa');
