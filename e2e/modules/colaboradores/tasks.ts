import { Click, Enter, Open, Task } from '@screenplay';
import { Account, Button, Field } from '@support';

export const Visit = {
  team: (query = '') => Open.url(`/colaboradores${query}`),
  member: (id: string, section?: string) => Open.url(`/colaboradores/${id}${section ? `?seccion=${section}` : ''}`),
};

/** Por la pantalla de acceso, como lo intentaría la persona. */
export const TryToSignIn = {
  as: (account: Account) =>
    Task.where(
      `intenta entrar como ${account.email}`,
      Open.url('/login'),
      Enter.theValue(account.email).into(Field('Correo electrónico')),
      Enter.thePassword(account.password).into(Field('Contraseña')),
      Click.on(Button('Iniciar sesión')),
    ),
};
