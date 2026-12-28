import { Click, Enter, Ensure, Open, Reload, containsText, hasAttribute, isGone, isVisible } from '@screenplay';
import { Button, ErrorMessage, Heading, PASSWORD, Toast, test } from '@support';
import { TheSavedAccount } from './questions';
import { ReadTheTotpSecret, SignIn, TurnOnTwoSteps, TypeAWrongCode, TypeTheCurrentCode, TypeTheUsedCode } from './tasks';
import { ActivateButton, DeactivateButton, TotpQr, TotpSecret, YourPasswordField } from './ui';

test.describe('Verificación en dos pasos', () => {
  test('la activa en su perfil, entra con el código y la puede desactivar', async ({ stage }) => {
    const company = await stage.newCompany();
    const member = await stage.newMember(company, 'supervisor');
    const person = await stage.signedIn(member);
    await person.attemptsTo(
      // Deja abierta la sesión de la API antes de que pida código para entrar.
      Ensure.eventually(TheSavedAccount(), (it) => it.toMatchObject({ totp_enabled: false })),
      TurnOnTwoSteps(),
      Reload.thePage(),
      Ensure.that(DeactivateButton, isVisible()),
      Ensure.eventually(TheSavedAccount(), (it) => it.toMatchObject({ totp_enabled: true })),
    );

    const elsewhere = await stage.visitor('Persona');
    elsewhere.remembers('clave', person.recalls<string>('clave'));
    await elsewhere.attemptsTo(
      SignIn.as(member),
      Ensure.that(Heading('Verificación en dos pasos'), isVisible()),
      TypeAWrongCode(),
      Ensure.that(ErrorMessage, isVisible()),
      Ensure.theUrl(/\/login/),
      TypeTheCurrentCode(),
      Ensure.theUrl(/\/inicio$/),

      Open.url('/perfil?tab=seguridad'),
      Click.on(DeactivateButton),
      Enter.thePassword(PASSWORD).into(YourPasswordField),
      TypeTheCurrentCode(),
      Click.on(Button('Desactivar')),
      Ensure.that(Toast, containsText('Desactivaste la verificación en dos pasos.')),
      Ensure.that(ActivateButton, isVisible()),
    );
    const last = await stage.visitor('Persona');
    await last.attemptsTo(SignIn.as(member), Ensure.theUrl(/\/inicio$/));
  });

  test('al activarla muestra el QR para escanear y la clave para escribirla a mano', async ({ stage }) => {
    const company = await stage.newCompany();
    const person = await stage.signedIn(company.admin);
    await person.attemptsTo(
      Open.url('/perfil?tab=seguridad'),
      Click.on(ActivateButton),
      Ensure.that(TotpSecret, isVisible()),
      Ensure.that(TotpQr, isVisible()),
      Ensure.that(TotpQr, hasAttribute('src', /^data:image\/png;base64,/)),
      // El QR es lo último que se prepara: si algo falló, el aviso ya habría salido.
      Ensure.that(Toast, isGone()),
    );
  });

  test('un código que ya se usó no abre otra sesión', async ({ stage }) => {
    const company = await stage.newCompany();
    const member = await stage.newMember(company, 'supervisor');
    const person = await stage.signedIn(member);
    await person.attemptsTo(TurnOnTwoSteps());

    // Alguien que vio el código por encima del hombro y sabe la contraseña.
    const stranger = await stage.visitor('Otra persona');
    stranger.remembers('código usado', person.recalls<string>('código escrito'));
    stranger.remembers('clave', person.recalls<string>('clave'));
    await stranger.attemptsTo(
      SignIn.as(member),
      Ensure.that(Heading('Verificación en dos pasos'), isVisible()),
      TypeTheUsedCode(),
      Ensure.that(ErrorMessage, containsText('Ese código ya se usó.')),
      Ensure.theUrl(/\/login/),
      // Con el siguiente sí entra.
      TypeTheCurrentCode(),
      Ensure.theUrl(/\/inicio$/),
    );
  });

  test('con un código equivocado no queda activada', async ({ stage }) => {
    const company = await stage.newCompany();
    const person = await stage.signedIn(company.admin);
    await person.attemptsTo(
      Open.url('/perfil?tab=seguridad'),
      Click.on(ActivateButton),
      ReadTheTotpSecret(),
      TypeAWrongCode(),
      Ensure.that(ErrorMessage, isVisible()),
      Reload.thePage(),
      Ensure.that(ActivateButton, isVisible()),
      Ensure.eventually(TheSavedAccount(), (it) => it.toMatchObject({ totp_enabled: false })),
    );
  });
});
