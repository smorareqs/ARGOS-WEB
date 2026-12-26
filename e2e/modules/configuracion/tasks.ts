import { Click, Open, Task } from '@screenplay';
import { MenuButton } from './ui';

export const Visit = {
  settings: (query = '') => Open.url(`/configuracion${query}`),
};

export const OpenTheMenu = () => Task.where('abre el menú', Click.on(MenuButton));
