import { Click, Ensure, Open, containsText, isVisible } from '@screenplay';
import { Button, Cast, ErrorMessage, Heading, test } from '@support';
import { SignIn } from './tasks';
import { TenantChooser } from './ui';

test.describe('Iniciar sesión', () => {
  test('con sus credenciales entra directo al inicio de su empresa', async ({ stage }) => {
    const ana = await stage.visitor('Ana');
    await ana.attemptsTo(SignIn.as(Cast.ana), Ensure.theUrl(/\/inicio$/), Ensure.that(Button('Menú de usuario'), isVisible()));
  });

  test('con la contraseña equivocada ve por qué no entró', async ({ stage }) => {
    const ana = await stage.visitor('Ana');
    await ana.attemptsTo(
      SignIn.withCredentials(Cast.ana.email, 'No.es.la.clave.1'),
      Ensure.that(ErrorMessage, containsText(/correo o contraseña/i)),
      Ensure.theUrl(/\/login/),
    );
  });

  test('quien trabaja en varias empresas elige a cuál entrar', async ({ stage }) => {
    const carlos = await stage.visitor('Carlos');
    await carlos.attemptsTo(
      SignIn.as(Cast.carlos),
      Ensure.that(TenantChooser, isVisible()),
      Click.on(Button(/Costa Limpia/)),
      Ensure.theUrl(/\/inicio$/),
      Ensure.that(Heading(/./).first(), isVisible()),
    );
  });

  test('la administradora de una empresa nueva entra a su panel vacío', async ({ stage }) => {
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(Open.url('/inicio'), Ensure.theUrl(/\/inicio$/), Ensure.that(Button('Menú de usuario'), isVisible()));
  });
});
