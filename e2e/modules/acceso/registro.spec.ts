import { Click, Ensure, Open, Reload, containsText, isVisible } from '@screenplay';
import { Button, ErrorMessage, Heading, Link, PASSWORD, Text, Toast, test, token } from '@support';
import { FillTheSignUp, ReceivesTheMail, SignIn, SignOut, TypeAWrongSignUpCode, TypeTheMailedCode } from './tasks';
import { SignUpButton, UserMenu } from './ui';

test.describe('Crear cuenta', () => {
  test('con sus datos y el código del correo entra a su empresa nueva, y vuelve a entrar con su contraseña', async ({ stage }) => {
    const email = `alta.${token()}@pruebas.gt`;
    const company = `Casas ${token()}`;
    const person = await stage.visitor('Persona nueva');
    await person.attemptsTo(
      Open.url('/registro?plan=completo'),
      Ensure.that(Text(/15 días de prueba con el plan Completo/), isVisible()),
      Click.on(SignUpButton),
      Ensure.that(ErrorMessage.withText('Escribe tu nombre.'), isVisible()),
      Ensure.that(ErrorMessage.withText('Escribe el nombre de tu empresa.'), isVisible()),
      Ensure.that(ErrorMessage.withText('Escribe un correo válido'), isVisible()),
      FillTheSignUp({ name: 'Marta Díaz', company, email }),
      Ensure.that(Heading('Revisa tu correo'), isVisible()),
      Ensure.that(Text(email), isVisible()),
      TypeAWrongSignUpCode(email),
      Ensure.that(Text('El código no es correcto. Usa el del último correo que te enviamos.'), isVisible()),
      TypeTheMailedCode(email),
      Ensure.theUrl(/\/inicio$/),
      Ensure.that(Toast, containsText(`Te damos la bienvenida a ${company}`)),
      Reload.thePage(),
      Ensure.that(UserMenu, isVisible()),
      // Con la sesión abierta no hay nada que registrar.
      Open.url('/registro'),
      Ensure.theUrl(/\/inicio$/),
      Open.url('/configuracion?tab=facturacion'),
      Ensure.that(Text(/En prueba/).first(), isVisible()),
      SignOut(),
      SignIn.withCredentials(email, PASSWORD),
      Ensure.theUrl(/\/inicio$/),
      Ensure.that(UserMenu, isVisible()),
    );
  });

  test('un correo que ya tiene cuenta no se delata: el aviso le llega solo a su dueño', async ({ stage }) => {
    const company = await stage.newCompany();
    const member = await stage.newMember(company, 'supervisor');
    const person = await stage.visitor('Persona');
    await person.attemptsTo(
      Open.url('/registro'),
      FillTheSignUp({ name: 'Otra Persona', company: 'Otra empresa', email: member.email }),
      Ensure.that(Heading('Revisa tu correo'), isVisible()),
      ReceivesTheMail(member.email, 'Ya tienes una cuenta en ARGOS'),
      Click.on(Button('Cambiar mis datos')),
      Ensure.that(SignUpButton, isVisible()),
      Click.on(Link('Iniciar sesión')),
      Ensure.theUrl(/\/login$/),
    );
  });
});
