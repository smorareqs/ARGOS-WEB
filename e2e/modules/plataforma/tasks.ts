import { BrowseTheWeb, Click, Enter, Interaction, Open, Task } from '@screenplay';
import { Button, Confirmation, Field } from '@support';
import { expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { CompanyCard, CompanySearch, EditCompanyPanel, InvoicesPanel, NewCompanyPanel, Option_ } from './ui';

export const OpenMenu = () => Task.where('abre el menú', Click.on(Button('Abrir menú')));

export const Console = {
  companies: () => Task.where('abre las empresas', Open.url('/plataforma/empresas')),
  plans: () => Task.where('abre los planes', Open.url('/plataforma/planes')),
  subscriptions: () => Task.where('abre las suscripciones', Open.url('/plataforma/suscripciones')),
  audit: () => Task.where('abre la bitácora', Open.url('/plataforma/bitacora')),
};

export const FindCompany = (name: string) => Task.where(`busca «${name}»`, Enter.theValue(name).into(CompanySearch));

export const CreateCompany = (name: string, adminEmail: string, ...modules: string[]) =>
  Task.where(
    `da de alta «${name}»`,
    Click.on(Button('Nueva empresa')),
    Enter.theValue(name).into(Field('Nombre').inside(NewCompanyPanel)),
    Enter.theValue(adminEmail).into(Field('Correo de quien la administrará').inside(NewCompanyPanel)),
    ...modules.map((m) => Click.on(Option_(m))),
    Click.on(Button('Crear empresa').inside(NewCompanyPanel)),
  );

export const EditCompany = (name: string) => Task.where(`edita «${name}»`, Click.on(Button('Editar').inside(CompanyCard(name))));
export const Toggle = (module: string) => Click.on(Option_(module));
export const SaveCompany = () => Click.on(Button('Guardar cambios').inside(EditCompanyPanel));

export const Suspend = (name: string) =>
  Task.where(
    `suspende «${name}»`,
    Click.on(Button('Suspender').inside(CompanyCard(name))),
    Click.on(Button('Suspender').inside(Confirmation)),
  );
export const Reactivate = (name: string) =>
  Task.where(
    `reactiva «${name}»`,
    Click.on(Button('Reactivar').inside(CompanyCard(name))),
    Click.on(Button('Reactivar').inside(Confirmation)),
  );

export const DownloadFromPanel = (number: string) =>
  Interaction.where(`descarga el PDF de ${number}`, async (actor) => {
    const page = BrowseTheWeb.as(actor).page;
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      InvoicesPanel.resolveFor(actor).getByRole('button', { name: 'Descargar PDF' }).first().click(),
    ]);
    expect(download.suggestedFilename()).toBe(`factura-${number.toLowerCase()}.pdf`);
    expect(readFileSync(await download.path()).subarray(0, 5).toString()).toBe('%PDF-');
  });

export const LogIn = (email: string, password: string) =>
  Task.where(
    `inicia sesión como ${email}`,
    Open.url('/login'),
    Enter.theValue(email).into(Field('Correo electrónico')),
    Enter.thePassword(password).into(Field('Contraseña')),
    Click.on(Button('Iniciar sesión')),
  );

export const AcceptInvitation = (link: string, fullName: string, password: string) =>
  Task.where(
    'acepta la invitación que le llegó por correo',
    Open.url(link),
    Enter.theValue(fullName).into(Field('Tu nombre completo')),
    Enter.thePassword(password).into(Field('Crea una contraseña')),
    Click.on(Button('Aceptar y entrar')),
  );
