import { expect } from '@playwright/test';
import { Actor, BrowseTheWeb, Click, Enter, Ensure, Interaction, Open, ReadTheMail, Task, containsText, isGone, isVisible } from '@screenplay';
import { Account, Button, MenuItem, PASSWORD, Toast } from '@support';
import { freshCode, wrongCode } from './totp';
import {
  ActivateButton, CodeDigit, CompanyName, CreatePasswordField, EmailField, ForgotPasswordLink, InviteeName, PasswordField, SendLinkButton, SignInButton,
  SignUpButton, TotpSecret, UserMenu, WorkEmail,
} from './ui';

export const SignIn = {
  /** Escribe correo y contraseña en la pantalla de acceso. */
  withCredentials: (email: string, password: string) =>
    Task.where(`inicia sesión como ${email}`, Open.url('/login'), SignIn.fillingTheForm(email, password)),
  /** En la pantalla de acceso que ya está abierta. */
  fillingTheForm: (email: string, password: string) =>
    Task.where(
      'llena el acceso y entra',
      Enter.theValue(email).into(EmailField),
      Enter.thePassword(password).into(PasswordField),
      Click.on(SignInButton),
    ),
  as: (account: Account) => SignIn.withCredentials(account.email, account.password),
};

export const SignOut = () => Task.where('cierra sesión', Click.on(UserMenu), Click.on(MenuItem('Cerrar sesión')));

export const AskForResetLink = (email: string) =>
  Task.where(
    'pide el enlace para crear una contraseña nueva',
    Open.url('/login'),
    Click.on(ForgotPasswordLink),
    // El paso anterior sale con una animación: hasta que se va hay dos campos de correo.
    Ensure.that(PasswordField, isGone()),
    Enter.theValue(email).into(EmailField),
    Click.on(SendLinkButton),
  );

/** Abre el enlace del último correo que apunta a esa pantalla. */
export const OpenTheMailedLink = (path: '/restablecer' | '/invitacion', email: string) =>
  Interaction.where(`abre el enlace ${path} de su correo`, async (actor) => {
    const link = await ReadTheMail.as(actor).linkTo(path, email);
    actor.remembers(path, link);
    await BrowseTheWeb.as(actor).page.goto(link);
  });

export const OpenAgain = (path: '/restablecer' | '/invitacion') =>
  Interaction.where(`vuelve a abrir el enlace ${path}`, async (actor) => {
    await BrowseTheWeb.as(actor).page.goto(actor.recalls<string>(path));
  });

export const FillTheSignUp = (data: { name: string; company: string; email: string }) =>
  Task.where(
    `se registra como ${data.email}`,
    Enter.theValue(data.name).into(InviteeName),
    Enter.theValue(data.company).into(CompanyName),
    Enter.theValue(data.email).into(WorkEmail),
    Enter.thePassword(PASSWORD).into(CreatePasswordField),
    Click.on(SignUpButton),
  );

export const TypeTheMailedCode = (email: string) =>
  Interaction.where('escribe el código que le llegó por correo', async (actor) => {
    await typeDigits(actor, await ReadTheMail.as(actor).codeFor(email));
  });

export const TypeAWrongSignUpCode = (email: string) =>
  Interaction.where('escribe un código equivocado', async (actor) => {
    const right = await ReadTheMail.as(actor).codeFor(email);
    await typeDigits(actor, right === '000000' ? '000001' : '000000');
  });

export const ReceivesTheMail = (email: string, subject: string) =>
  Interaction.where(`recibe el correo «${subject}»`, async (actor) => {
    await expect.poll(() => ReadTheMail.as(actor).sentTo(email).at(-1)?.subject, { timeout: 20_000 }).toBe(subject);
  });

const typeDigits = async (actor: Actor, digits: string) => {
  for (let i = 0; i < 6; i++) await CodeDigit(i + 1).resolveFor(actor).fill(digits[i]);
};

const TypeCode = (code: () => string | Promise<string>) =>
  Interaction.where('escribe el código de 6 dígitos', async (actor) => {
    const digits = await code();
    // La pantalla toma el foco al aparecer; llenar desde la primera casilla.
    for (let i = 0; i < 6; i++) await CodeDigit(i + 1).resolveFor(actor).fill(digits[i]);
    actor.remembers('código escrito', digits);
  });

export const ReadTheTotpSecret = () =>
  Interaction.where('anota la clave para su app de autenticación', async (actor) => {
    actor.remembers('clave', (await TotpSecret.resolveFor(actor).innerText()).replace(/\s+/g, ''));
  });

/** Un código vigente que todavía no se ha usado. */
export const TypeTheCurrentCode = () =>
  Interaction.where('escribe el código vigente', async (actor) => {
    await actor.attemptsTo(TypeCode(() => freshCode(actor.recalls<string>('clave'))));
  });

/** El mismo código que esa persona ya usó para entrar. */
export const TypeTheUsedCode = () =>
  Interaction.where('escribe un código que ya se usó', async (actor) => {
    await actor.attemptsTo(TypeCode(() => actor.recalls<string>('código usado')));
  });

export const TypeAWrongCode = () =>
  Interaction.where('escribe un código que no es', async (actor) => {
    await actor.attemptsTo(TypeCode(() => wrongCode(actor.recalls<string>('clave'))));
  });

export const TurnOnTwoSteps = () =>
  Task.where(
    'activa la verificación en dos pasos',
    Open.url('/perfil?tab=seguridad'),
    Click.on(ActivateButton),
    ReadTheTotpSecret(),
    // Al llenar la última casilla se confirma sola.
    TypeTheCurrentCode(),
    Ensure.that(Toast, containsText('Verificación en dos pasos activa')),
    Ensure.that(Button('Desactivar'), isVisible()),
  );
