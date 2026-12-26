import { expect } from '@playwright/test';
import { Click, Ensure, Enter, Open, Question, ReadTheMail, Reload, containsText, isChecked, isGone, isVisible } from '@screenplay';
import { Button, Cast, ErrorMessage, Field, PASSWORD, Stage, Text, Toast, test, token, unique } from '@support';
import { AcceptInvitation, OpenMenu, Console, CreateCompany, EditCompany, FindCompany, LogIn, Reactivate, SaveCompany, Suspend, Toggle } from './tasks';
import { Checkbox, CompanyCard, EditCompanyPanel, MenuLink, NewCompanyPanel } from './ui';

const companyByName = (stage: Stage, name: string) =>
  Question.about(`cómo quedó «${name}»`, async () => {
    const list = await stage.apiOf(Cast.paula).get<{ name: string; is_active: boolean; features: Record<string, boolean> }[]>(
      '/platform/tenants',
      { limit: 1000 },
    );
    return list.find((t) => t.name === name) ?? null;
  });

test.describe('Empresas', () => {
  test('da de alta una empresa y su administradora entra con la invitación', async ({ stage }) => {
    const paula = await stage.signedIn(Cast.paula);
    const name = unique('Lago Azul');
    const email = `alta.${token()}@pruebas.gt`;
    await paula.attemptsTo(
      Console.companies(),
      CreateCompany(name, email, 'Parqueos'),
      Ensure.that(Toast, containsText(`${name} está lista. Avisamos por correo a ${email}.`)),
      Reload.thePage(),
      FindCompany(name),
      Ensure.that(CompanyCard(name), containsText('Activa')),
      Ensure.that(CompanyCard(name), containsText('Reservas')),
      Ensure.that(CompanyCard(name), containsText('Parqueos')),
      Ensure.eventually(companyByName(stage, name), (it) =>
        it.toMatchObject({ features: { reservations: true, parking: true, guest_chat: false, payroll: false } }),
      ),
    );
    const link = await new ReadTheMail().linkTo('/invitacion', email);
    const admin = await stage.visitor('Administradora');
    await admin.attemptsTo(
      AcceptInvitation(link, 'Administradora Nueva', PASSWORD),
      Ensure.theUrl(/\/inicio$/),
      OpenMenu(),
      Ensure.that(MenuLink('Parqueos'), isVisible()),
      Ensure.that(MenuLink('Áreas comunes'), isGone()),
    );
  });

  test('no deja crear sin nombre, con correo mal escrito ni con un identificador repetido', async ({ stage }) => {
    const existing = await stage.newCompany();
    const paula = await stage.signedIn(Cast.paula);
    await paula.attemptsTo(
      Console.companies(),
      Click.on(Button('Nueva empresa')),
      Click.on(Button('Crear empresa').inside(NewCompanyPanel)),
      Ensure.that(NewCompanyPanel, containsText('Escribe el nombre.')),
      Enter.theValue(unique('Repetida')).into(Field('Nombre').inside(NewCompanyPanel)),
      Enter.theValue('esto no es un correo').into(Field('Correo de quien la administrará').inside(NewCompanyPanel)),
      Click.on(Button('Crear empresa').inside(NewCompanyPanel)),
      Ensure.that(ErrorMessage.inside(NewCompanyPanel).first(), isVisible()),
      Enter.theValue('').into(Field('Correo de quien la administrará').inside(NewCompanyPanel)),
      Enter.theValue(existing.slug).into(Field('Identificador').inside(NewCompanyPanel)),
      Click.on(Button('Crear empresa').inside(NewCompanyPanel)),
      Ensure.that(NewCompanyPanel, containsText('Ya hay una empresa con ese identificador.')),
    );
  });

  test('cambia el nombre y los módulos, y la empresa lo ve en su menú', async ({ stage }) => {
    const company = await stage.newCompany();
    const paula = await stage.signedIn(Cast.paula);
    const renamed = unique('Renombrada');
    await paula.attemptsTo(
      Console.companies(),
      FindCompany(company.name),
      EditCompany(company.name),
      Ensure.that(Checkbox('Parqueos'), isChecked()),
      Toggle('Parqueos'),
      Enter.theValue(renamed).into(Field('Nombre').inside(EditCompanyPanel)),
      SaveCompany(),
      Ensure.that(Toast, containsText('Guardamos los cambios de la empresa.')),
      Ensure.eventually(companyByName(stage, renamed), (it) => it.toMatchObject({ features: { parking: false, reservations: true } })),
    );
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      OpenMenu(),
      Ensure.that(MenuLink('Reservas'), isVisible()),
      Ensure.that(MenuLink('Parqueos'), isGone()),
      Open.url('/parqueos'),
      Ensure.that(Text('Este módulo no está activo en tu empresa.'), isVisible()),
    );
    await expect(stage.apiOf(company.admin).get('/parking/spaces')).rejects.toMatchObject({ status: 403 });
  });

  test('suspender saca a su gente y no la deja entrar; al reactivarla vuelve', async ({ stage }) => {
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(Open.url('/inicio'), Ensure.that(Button('Menú de usuario'), isVisible()));
    const paula = await stage.signedIn(Cast.paula);
    await paula.attemptsTo(
      Console.companies(),
      FindCompany(company.name),
      Suspend(company.name),
      Ensure.that(Toast, containsText(`${company.name} quedó suspendida.`)),
      Ensure.that(CompanyCard(company.name), containsText('Suspendida')),
    );
    await admin.attemptsTo(Reload.thePage(), Ensure.theUrl(/\/login/), Ensure.that(Button('Iniciar sesión'), isVisible()));
    const again = await stage.visitor('Administradora');
    await again.attemptsTo(
      LogIn(company.admin.email, PASSWORD),
      Ensure.that(ErrorMessage, isVisible()),
      Ensure.theUrl(/\/login/),
    );
    await paula.attemptsTo(
      Reactivate(company.name),
      Ensure.that(CompanyCard(company.name), containsText('Activa')),
      Ensure.eventually(companyByName(stage, company.name), (it) => it.toMatchObject({ is_active: true })),
    );
    await again.attemptsTo(LogIn(company.admin.email, PASSWORD), Ensure.theUrl(/\/inicio$/));
  });

  test('nadie de una empresa puede entrar a la administración de ARGOS', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    await ana.attemptsTo(Open.url('/inicio'), OpenMenu(), Ensure.that(MenuLink('Inicio'), isVisible()), Ensure.that(MenuLink('Empresas'), isGone()));
    for (const path of ['empresas', 'planes', 'suscripciones', 'bitacora']) {
      await ana.attemptsTo(Open.url(`/plataforma/${path}`), Ensure.theUrl(/\/inicio$/));
    }
    const api = stage.apiOf(Cast.ana);
    await expect(api.get('/platform/tenants')).rejects.toMatchObject({ status: 403 });
    await expect(api.get('/platform/subscriptions')).rejects.toMatchObject({ status: 403 });
    await expect(api.post('/platform/plans', {})).rejects.toMatchObject({ status: expect.any(Number) });
  });
});
