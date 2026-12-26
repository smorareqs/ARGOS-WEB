import { Click, Enter, Ensure, Open, Reload, containsText, isVisible } from '@screenplay';
import { Button, Field, Heading, MenuItem, Option, test } from '@support';
import { TheSavedAccount } from './questions';
import { SignIn } from './tasks';
import { LanguageChoice, PageTitle, SaveChanges, UserMenu } from './ui';

test.describe('Idioma', () => {
  test('lo elige en el perfil, se guarda en su cuenta y vuelve con él en otro equipo', async ({ stage }) => {
    const company = await stage.newCompany();
    const member = await stage.newMember(company, 'supervisor');
    const person = await stage.signedIn(member);
    await person.attemptsTo(
      Open.url('/perfil'),
      Click.on(Option('English')),
      Click.on(SaveChanges),
      Ensure.that(Field('Full name'), isVisible()),
      Ensure.that(Button('User menu'), isVisible()),
      Ensure.eventually(TheSavedAccount(), (it) => it.toMatchObject({ language: 'en' })),
      Reload.thePage(),
      Ensure.that(Field('Full name'), isVisible()),
    );
    // Otro navegador, todavía en español: al entrar manda la cuenta.
    const elsewhere = await stage.visitor('En otro equipo');
    await elsewhere.attemptsTo(SignIn.as(member), Ensure.that(Button('User menu'), isVisible()), Ensure.that(Heading(/^Good (morning|afternoon|evening),/), isVisible()));
  });

  test('cambia a francés desde el menú de usuario y regresa a español', async ({ stage }) => {
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/perfil'),
      Click.on(UserMenu),
      Click.on(MenuItem('Français')),
      Ensure.that(Field('Nom complet'), isVisible()),
      Ensure.eventually(TheSavedAccount(), (it) => it.toMatchObject({ language: 'fr' })),
      Click.on(Button("Menu de l'utilisateur")),
      Click.on(MenuItem('Español')),
      Ensure.that(PageTitle(company.admin.name), isVisible()),
      Ensure.that(Field('Nombre completo'), isVisible()),
      Ensure.eventually(TheSavedAccount(), (it) => it.toMatchObject({ language: 'es' })),
    );
  });

  test('lo elegido en el acceso, antes de entrar, queda en la cuenta', async ({ stage }) => {
    const company = await stage.newCompany();
    const person = await stage.visitor('Persona');
    await person.attemptsTo(
      Open.url('/login'),
      Click.on(Button('Cambiar idioma: Español')),
      Click.on(LanguageChoice('English')),
      Ensure.that(Heading('Welcome back'), isVisible()),
      Enter.theValue(company.admin.email).into(Field('Email')),
      Enter.thePassword(company.admin.password).into(Field('Password')),
      Click.on(Button('Sign in')),
      Ensure.that(Button('User menu'), isVisible()),
      Ensure.that(Heading(/^Good (morning|afternoon|evening),/), containsText('Good')),
    );
    const check = await stage.signedIn(company.admin);
    await check.attemptsTo(Ensure.eventually(TheSavedAccount(), (it) => it.toMatchObject({ language: 'en' })));
  });
});
