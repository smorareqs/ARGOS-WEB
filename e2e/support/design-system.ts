import { Target } from '../screenplay/target';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Piezas comunes del design system (src/app/shared), buscadas como las ve una
 * persona. Los módulos definen solo lo propio en su `ui.ts`.
 */
export const Button = (name: string | RegExp) =>
  Target.the(`botón «${name}»`).by((s) => s.getByRole('button', { name, exact: typeof name === 'string' }));

export const Link = (name: string | RegExp) =>
  Target.the(`enlace «${name}»`).by((s) => s.getByRole('link', { name, exact: typeof name === 'string' }));

export const Heading = (name: string | RegExp) =>
  Target.the(`título «${name}»`).by((s) => s.getByRole('heading', { name }));

/** Campo por su etiqueta (app-form-field agrega «*» u «(opcional)»). */
export const Field = (label: string) =>
  Target.the(`campo «${label}»`).by((s) =>
    s.getByLabel(new RegExp(`^\\s*${escape(label)}\\s*(\\*|\\(opcional\\))?\\s*$`)),
  );

/** Pestaña (app-tabs); puede llevar un contador después del nombre. */
export const Tab = (label: string) =>
  Target.the(`pestaña «${label}»`).by((s) => s.getByRole('tab', { name: new RegExp(`^\\s*${escape(label)}\\s*\\d*\\s*$`) }));

/** Opción de app-segmented o de app-filter-chips; puede llevar contador. */
export const Option = (label: string) =>
  Target.the(`opción «${label}»`).by((s) => s.getByRole('radio', { name: new RegExp(`^\\s*${escape(label)}\\s*\\d*\\s*$`) }));

export const MenuItem = (name: string | RegExp) =>
  Target.the(`opción de menú «${name}»`).by((s) => s.getByRole('menuitem', { name }));

/** Panel lateral abierto (app-drawer), con o sin nombre. */
export const Drawer = (label?: string | RegExp) =>
  Target.the(label ? `panel «${label}»` : 'panel lateral').by((s) => s.getByRole('dialog', label ? { name: label } : {}));

/** Diálogo de confirmación (app-confirm-outlet). */
export const Confirmation = Target.the('diálogo de confirmación').by((s) => s.getByRole('alertdialog'));

/** Aviso corto de abajo a la derecha (toast). */
export const Toast = Target.the('aviso').by((s) => s.locator('app-toast-outlet').getByRole('status'));

/** Mensaje de error de un campo o de un formulario. */
export const ErrorMessage = Target.the('mensaje de error').by((s) => s.getByRole('alert'));

/** Fila de una tabla que contiene ese texto. */
export const Row = (text: string | RegExp) =>
  Target.the('fila').by((s) => s.getByRole('row')).withText(text);

export const Text = (text: string | RegExp) =>
  Target.the(`texto «${text}»`).by((s) => s.getByText(text, { exact: typeof text === 'string' }));
