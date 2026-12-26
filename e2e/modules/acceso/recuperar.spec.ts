import { Click, Enter, Ensure, containsText, isGone, isVisible } from '@screenplay';
import { Button, ErrorMessage, Heading, PASSWORD, test } from '@support';
import { AskForResetLink, OpenAgain, OpenTheMailedLink, SignIn } from './tasks';
import { NewPasswordField, RepeatPasswordField, SavePasswordButton } from './ui';

test.describe('Olvidé mi contraseña', () => {
  test('con el enlace del correo crea una nueva, y el enlace sirve una sola vez', async ({ stage }) => {
    const company = await stage.newCompany();
    const member = await stage.newMember(company, 'supervisor');
    const person = await stage.visitor('Persona');
    const nueva = 'Otra.Clave.2027';
    await person.attemptsTo(
      AskForResetLink(member.email),
      Ensure.that(Heading('Revisa tu correo'), isVisible()),
      OpenTheMailedLink('/restablecer', member.email),
      // El token no queda en la barra de direcciones.
      Ensure.theUrl(/\/restablecer$/),
      Enter.thePassword('corta').into(NewPasswordField),
      Enter.thePassword('corta').into(RepeatPasswordField),
      Click.on(SavePasswordButton),
      Ensure.that(ErrorMessage, containsText('Usa al menos 8 caracteres.')),
      Enter.thePassword(nueva).into(NewPasswordField),
      Enter.thePassword(`${nueva}x`).into(RepeatPasswordField),
      Click.on(SavePasswordButton),
      Ensure.that(ErrorMessage, containsText('Las dos contraseñas no coinciden.')),
      Enter.thePassword(nueva).into(RepeatPasswordField),
      Click.on(SavePasswordButton),
      Ensure.that(Heading('Listo, ya puedes entrar'), isVisible()),

      SignIn.withCredentials(member.email, PASSWORD),
      Ensure.that(ErrorMessage, containsText(/correo o contraseña/i)),
      SignIn.withCredentials(member.email, nueva),
      Ensure.theUrl(/\/inicio$/),
    );

    const other = await stage.visitor('Otra pestaña');
    other.remembers('/restablecer', person.recalls<string>('/restablecer'));
    await other.attemptsTo(
      OpenAgain('/restablecer'),
      Enter.thePassword('Una.Mas.2027').into(NewPasswordField),
      Enter.thePassword('Una.Mas.2027').into(RepeatPasswordField),
      Click.on(SavePasswordButton),
      Ensure.that(Heading('El enlace ya no sirve'), isVisible()),
      Click.on(Button('Pedir otro enlace')),
      Ensure.that(Heading('Recupera tu acceso'), isVisible()),
    );
  });

  test('con un correo que no existe responde igual, sin delatar quién tiene cuenta', async ({ stage }) => {
    const visitor = await stage.visitor();
    await visitor.attemptsTo(
      AskForResetLink('nadie.de.nadie@pruebas.gt'),
      Ensure.that(Heading('Revisa tu correo'), isVisible()),
      // El formulario anterior termina de salir.
      Ensure.that(Heading('Recupera tu acceso'), isGone()),
      Click.on(Button('Volver a iniciar sesión')),
      Ensure.that(Button('Iniciar sesión'), isVisible()),
    );
  });
});
