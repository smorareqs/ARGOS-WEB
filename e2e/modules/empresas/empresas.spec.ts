import { Click, Ensure, Open, Reload, containsText, isGone, isVisible } from '@screenplay';
import { Button, Row, Toast, test, unique } from '@support';
import { CreateTheCompany, OpenTheCompanyForm, SwitchTo } from './tasks';
import { AddCompanyPanel, CompanyMenu } from './ui';

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true };

test.describe('Varias empresas de la misma persona', () => {
  test('quien administra una agrega otra, entra con su misma cuenta y el personal no se mezcla', async ({ stage }) => {
    const first = await stage.newCompany();
    const worker = await stage.newMember(first, 'cleaner');
    const second = unique('Entre Arenas');
    const admin = await stage.signedIn(first.admin);

    await admin.attemptsTo(
      Open.url('/colaboradores'),
      Ensure.that(Row(worker.email), isVisible()),
      OpenTheCompanyForm(),
      Click.on(Button('Crear empresa').inside(AddCompanyPanel)),
      Ensure.that(AddCompanyPanel, containsText('Escribe un nombre de al menos 2 letras.')),
      CreateTheCompany(second),
      Ensure.that(Toast, containsText(`Listo: ya estás en ${second}.`)),
      Ensure.theUrl(/\/inicio$/),
      Ensure.that(CompanyMenu, containsText(second)),
      Reload.thePage(),
      Ensure.that(CompanyMenu, containsText(second)),
      // La nueva empieza solo con quien la creó.
      Open.url('/colaboradores'),
      Ensure.that(Row(first.admin.email), isVisible()),
      Ensure.that(Row(worker.email), isGone()),
      SwitchTo(first.name),
      Ensure.that(Toast.withText(`Ahora estás en ${first.name}.`), isVisible()),
      Open.url('/colaboradores'),
      Ensure.that(Row(worker.email), isVisible()),
    );
  });

  test('no deja repetir una empresa que ya tiene', async ({ stage }) => {
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/inicio'),
      OpenTheCompanyForm(),
      CreateTheCompany(company.name.toUpperCase()),
      Ensure.that(AddCompanyPanel, containsText('Ya tienes una empresa con ese nombre.')),
    );
  });

  test('desde el teléfono también se agrega y se cambia de empresa', async ({ stage }) => {
    const company = await stage.newCompany();
    const second = unique('Entre Arenas');
    const admin = await stage.signedIn(company.admin, PHONE);
    await admin.attemptsTo(
      Open.url('/inicio'),
      OpenTheCompanyForm(),
      CreateTheCompany(second),
      Ensure.that(Toast, containsText(`Listo: ya estás en ${second}.`)),
      SwitchTo(company.name),
      Ensure.that(Toast.withText(`Ahora estás en ${company.name}.`), isVisible()),
    );
  });

  test('quien no administra la empresa no puede agregar otra', async ({ stage }) => {
    const company = await stage.newCompany();
    const person = await stage.signedIn(await stage.newMember(company, 'supervisor'));
    await person.attemptsTo(Open.url('/inicio'), Ensure.that(CompanyMenu, isGone()));
  });
});
