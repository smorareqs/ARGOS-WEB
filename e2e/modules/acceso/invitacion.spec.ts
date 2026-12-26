import { Click, Enter, Ensure, Open, Reload, containsText, isGone, isVisible } from '@screenplay';
import { ErrorMessage, Heading, PASSWORD, Text, Toast, test, token } from '@support';
import { inviteByApi } from './data';
import { TurnOnTwoSteps, TypeTheCurrentCode, SignIn } from './tasks';
import {
  AcceptButton, CompanySwitcher, CreatePasswordField, InviteeName, UserMenu, YourPasswordField,
} from './ui';

test.describe('Aceptar una invitación', () => {
  test('quien no tiene cuenta escribe su nombre, crea su contraseña y entra a la empresa', async ({ stage }) => {
    const company = await stage.newCompany();
    const email = `nueva.${token()}@pruebas.gt`;
    const link = await inviteByApi(stage, company, email, 'supervisor');
    const person = await stage.visitor('Persona invitada');
    await person.attemptsTo(
      Open.url(link),
      Ensure.that(Text(company.name), isVisible()),
      Ensure.that(Heading('Crea tu acceso'), isVisible()),
      Click.on(AcceptButton),
      Ensure.that(ErrorMessage.withText('Escribe tu nombre.'), isVisible()),
      Enter.theValue('Nora Invitada').into(InviteeName),
      Enter.thePassword(PASSWORD).into(CreatePasswordField),
      Click.on(AcceptButton),
      Ensure.theUrl(/\/inicio$/),
      Ensure.that(Toast, containsText(`Te damos la bienvenida a ${company.name}`)),
      Reload.thePage(),
      Ensure.that(UserMenu, isVisible()),
      Open.url(link),
      Ensure.that(Heading('La invitación ya no sirve'), isVisible()),
    );
  });

  test('quien ya tiene cuenta entra con su contraseña y su código, y queda con las dos empresas', async ({ stage }) => {
    const first = await stage.newCompany();
    const second = await stage.newCompany();
    const member = await stage.newMember(first, 'supervisor');
    const session = await stage.signedIn(member);
    await session.attemptsTo(TurnOnTwoSteps());

    const link = await inviteByApi(stage, second, member.email, 'supervisor');
    const person = await stage.visitor('Persona');
    person.remembers('clave', session.recalls<string>('clave'));
    await person.attemptsTo(
      Open.url(link),
      Ensure.that(Heading('Entra para sumarte'), isVisible()),
      Ensure.that(InviteeName, isGone()),
      Enter.thePassword('No.es.la.clave.1').into(YourPasswordField),
      Click.on(AcceptButton),
      Ensure.that(ErrorMessage, containsText(/contraseña/i)),
      Enter.thePassword(PASSWORD).into(YourPasswordField),
      Click.on(AcceptButton),
      Ensure.that(Heading('Verificación en dos pasos'), isVisible()),
      TypeTheCurrentCode(),
      Ensure.theUrl(/\/inicio$/),
      Ensure.that(CompanySwitcher, containsText(second.name)),
      Click.on(CompanySwitcher),
      Ensure.that(Text(first.name).first(), isVisible()),
    );
    // El acceso normal pide ahora elegir entre las dos.
    const again = await stage.visitor('Persona');
    again.remembers('clave', session.recalls<string>('clave'));
    await again.attemptsTo(
      SignIn.as(member),
      TypeTheCurrentCode(),
      Ensure.that(Heading('Elige una empresa'), isVisible()),
    );
  });
});
