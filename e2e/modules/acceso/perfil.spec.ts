import { Click, Enter, Ensure, Open, Reload, containsText, hasCount, hasValue, isGone, isVisible } from '@screenplay';
import { Button, Confirmation, ErrorMessage, Link, PASSWORD, Tab, Text, Toast, test } from '@support';
import { TheSavedAccount } from './questions';
import { SignIn } from './tasks';
import {
  ChangePasswordButton, CurrentPassword, FullName, PageTitle, Phone, ProfileNewPassword, ProfileRepeatPassword,
  SaveChanges, Session, Sessions, SignInButton, UserMenu,
} from './ui';

test.describe('Mi perfil', () => {
  test('cambia su nombre y su teléfono y quedan guardados', async ({ stage }) => {
    const company = await stage.newCompany();
    const member = await stage.newMember(company, 'supervisor');
    const person = await stage.signedIn(member);
    await person.attemptsTo(
      Open.url('/perfil'),
      Ensure.that(FullName, hasValue(member.name)),
      Ensure.that(Text('Todo guardado'), isVisible()),
      Ensure.that(SaveChanges, isGone()),
      Enter.theValue('').into(FullName),
      Ensure.that(ErrorMessage, containsText('Escribe tu nombre.')),
      Enter.theValue('Renata Cambiada').into(FullName),
      Enter.theValue('+502 5555 1234').into(Phone),
      Click.on(SaveChanges),
      Ensure.that(Toast, containsText('Guardamos tus datos.')),
      Ensure.that(PageTitle('Renata Cambiada'), isVisible()),
      Reload.thePage(),
      Ensure.that(FullName, hasValue('Renata Cambiada')),
      Ensure.that(Phone, hasValue('+502 5555 1234')),
      Ensure.eventually(TheSavedAccount(), (it) => it.toMatchObject({ full_name: 'Renata Cambiada', phone: '+502 5555 1234' })),
    );
  });

  test('cambia su contraseña: exige la actual y cierra la sesión de sus otros equipos', async ({ stage }) => {
    const company = await stage.newCompany();
    const member = await stage.newMember(company, 'supervisor');
    const other = await stage.signedIn(member);
    await other.attemptsTo(Open.url('/inicio'), Ensure.that(UserMenu, isVisible()));
    const person = await stage.signedIn(member);
    const nueva = 'Clave.Nueva.2027';
    await person.attemptsTo(
      Open.url('/perfil?tab=seguridad'),
      Enter.thePassword('No.es.la.clave.1').into(CurrentPassword),
      Enter.thePassword(nueva).into(ProfileNewPassword),
      Enter.thePassword(nueva).into(ProfileRepeatPassword),
      Click.on(ChangePasswordButton),
      Ensure.that(ErrorMessage, containsText(/contraseña/i)),
      Enter.thePassword(PASSWORD).into(CurrentPassword),
      Click.on(ChangePasswordButton),
      Ensure.that(Toast, containsText('Tu contraseña cambió.')),
      Reload.thePage(),
      Ensure.that(PageTitle(member.name), isVisible()),
    );
    await other.attemptsTo(Reload.thePage(), Ensure.theUrl(/\/login/));
    const again = await stage.visitor('Persona');
    await again.attemptsTo(
      SignIn.withCredentials(member.email, PASSWORD),
      Ensure.that(ErrorMessage, containsText(/correo o contraseña/i)),
      SignIn.withCredentials(member.email, nueva),
      Ensure.theUrl(/\/inicio$/),
    );
  });

  test('ve sus sesiones abiertas, cierra una y luego todas las demás', async ({ stage }) => {
    const company = await stage.newCompany();
    const member = await stage.newMember(company, 'supervisor');
    const elsewhere = await stage.visitor('En otra computadora');
    await elsewhere.attemptsTo(SignIn.as(member), Ensure.theUrl(/\/inicio$/));
    const person = await stage.signedIn(member);
    await person.attemptsTo(
      Open.url('/perfil?tab=sesiones'),
      Ensure.that(Session('Esta sesión'), hasCount(1)),
      // La que se abrió por la pantalla se reconoce por su navegador.
      Ensure.that(Session(/Chrome en/), isVisible()),
      Click.on(Button('Cerrar').inside(Session(/Chrome en/))),
      Click.on(Button('Cerrar sesión').inside(Confirmation)),
      Ensure.that(Toast, containsText('Cerramos esa sesión.')),
      Ensure.that(Session(/Chrome en/), isGone()),
    );
    // En el acto: sin recargar, lo siguiente que hace allá lo saca.
    await elsewhere.attemptsTo(
      Click.on(Button('Abrir menú')),
      Click.on(Link('Propiedades').first()),
      Ensure.theUrl(/\/login\?motivo=sesion/),
      Ensure.that(SignInButton, isVisible()),
    );
    await person.attemptsTo(
      Click.on(Button('Cerrar las demás')),
      Click.on(Button('Cerrar las demás').inside(Confirmation)),
      Ensure.that(Toast, containsText('Cerramos tus otras sesiones.')),
      Ensure.that(Sessions, hasCount(1)),
      Reload.thePage(),
      Ensure.that(Tab('Sesiones'), containsText('1')),
      Ensure.that(Sessions, hasCount(1)),
    );
  });
});
