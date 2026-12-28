import { Click, Ensure, Open, Reload, containsText, isVisible } from '@screenplay';
import { Button, Link, MenuItem, Text, Toast, test } from '@support';
import { joinByApi, suspendByApi } from './data';
import { SignIn, SignOut } from './tasks';
import { CompanySwitcher, PageTitle, SignInButton, TenantChooser, UserMenu } from './ui';

test.describe('La sesión', () => {
  test('al cerrar sesión vuelve al acceso y ya no puede entrar sin credenciales', async ({ stage }) => {
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      SignOut(),
      Ensure.theUrl(/\/login$/),
      Ensure.that(Toast, containsText('Cerraste sesión en este equipo.')),
      Open.url('/propiedades'),
      Ensure.theUrl(/\/login\?volver=%2Fpropiedades$/),
      Reload.thePage(),
      Ensure.that(SignInButton, isVisible()),
    );
  });

  test('después de entrar lo lleva a lo que había pedido, con sus filtros', async ({ stage }) => {
    const company = await stage.newCompany();
    const person = await stage.visitor('Persona');
    await person.attemptsTo(
      Open.url('/alertas?estado=resolved'),
      Ensure.theUrl(/\/login\?volver=/),
      SignIn.fillingTheForm(company.admin.email, company.admin.password),
      Ensure.theUrl(/\/alertas\?estado=resolved$/),
      Ensure.that(PageTitle('Alertas'), isVisible()),
      // Con la sesión abierta, el acceso no se vuelve a mostrar.
      Open.url('/login'),
      Ensure.theUrl(/\/inicio$/),
    );
  });

  test('no sirve «volver» para mandar a alguien a otro sitio', async ({ stage }) => {
    const company = await stage.newCompany();
    const person = await stage.visitor('Persona');
    await person.attemptsTo(
      Open.url('/login?volver=%2F%2Fejemplo.com'),
      SignIn.fillingTheForm(company.admin.email, company.admin.password),
      Ensure.theUrl(/localhost:4300\/inicio$/),
    );
  });

  test('si la sesión deja de valer, la siguiente acción lo manda a entrar y le explica por qué', async ({ stage }) => {
    const company = await stage.newCompany();
    const member = await stage.newMember(company, 'supervisor');
    const person = await stage.signedIn(member);
    await person.attemptsTo(Open.url('/inicio'), Ensure.that(UserMenu, isVisible()));
    await suspendByApi(stage, company, member);
    await person.attemptsTo(
      Click.on(Button('Abrir menú')),
      Click.on(Link('Propiedades').first()),
      Ensure.theUrl(/\/login\?motivo=sesion/),
      Ensure.that(Text('Tu sesión venció por seguridad. Inicia sesión de nuevo para continuar.'), isVisible()),
    );
  });

  test('quien está en dos empresas cambia de una a otra sin cerrar sesión', async ({ stage }) => {
    const first = await stage.newCompany();
    const second = await stage.newCompany();
    const member = await stage.newMember(first, 'supervisor');
    await joinByApi(stage, second, member, 'security');
    const person = await stage.visitor('Persona');
    await person.attemptsTo(
      SignIn.as(member),
      Ensure.that(TenantChooser, isVisible()),
      Click.on(Button(new RegExp(first.name))),
      Ensure.theUrl(/\/inicio$/),
      Ensure.that(CompanySwitcher, containsText(first.name)),
      Click.on(CompanySwitcher),
      Click.on(MenuItem(second.name)),
      Ensure.that(Toast, containsText(`Ahora estás en ${second.name}.`)),
      Ensure.that(CompanySwitcher, containsText(second.name)),
      Reload.thePage(),
      Ensure.that(CompanySwitcher, containsText(second.name)),
      // En la segunda es de seguridad: no ve la bitácora.
      Open.url('/bitacora'),
      Ensure.theUrl(/\/inicio$/),
      Ensure.that(Toast, containsText('No tienes acceso a esa sección.')),
    );
  });
});
