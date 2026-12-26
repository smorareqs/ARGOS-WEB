import { Choose, Click, Ensure, Enter, Open, Reload, containsText, hasCount, isChecked, isDisabled, isGone, isVisible } from '@screenplay';
import { expect } from '@playwright/test';
import { Button, Confirmation, Field, Heading, Row, Tab, Toast, test, unique } from '@support';
import { aCompany } from './data';
import { Role, TheRole } from './questions';
import { OpenTheMenu, Visit } from './tasks';
import { BaseRole, NavLink, NewRolePanel, PageBody, Permission, PermissionLabel, RoleInList, Section } from './ui';

test.describe('Configuración: roles y permisos', () => {
  test('a un rol propio se le quita un permiso y la persona deja de ver la sección', async ({ stage }) => {
    const { company, admin, api } = await aCompany(stage);
    const name = unique('Encargada');

    await admin.attemptsTo(
      Visit.settings(),
      Click.on(Tab('Roles y permisos')),
      Ensure.theUrl(/tab=roles/),
      Click.on(Button('Nuevo rol')),
      Click.on(Button('Crear rol').inside(NewRolePanel)),
      Ensure.that(NewRolePanel, containsText('Escribe un nombre de al menos 2 letras.')),
      Ensure.that(NewRolePanel, containsText('Elige un rol de partida.')),
      Enter.theValue(name).into(Field('Nombre').inside(NewRolePanel)),
      Choose.option('Supervisor').from(BaseRole),
      Click.on(Button('Crear rol').inside(NewRolePanel)),
      Ensure.that(Toast, containsText(`Creaste el rol ${name}.`)),
      Ensure.that(Permission('Ver colaboradores'), isChecked()),
    );
    const created = (await api.get<{ items: Role[] }>(`/tenants/${company.id}/roles`)).items.find((r) => r.name === name)!;
    const account = await stage.newMember(company, created.key);
    const person = await stage.signedIn(account);
    await person.attemptsTo(
      Open.url('/colaboradores'),
      Ensure.that(Row(account.email), isVisible()),
      OpenTheMenu(),
      Ensure.that(NavLink('Colaboradores'), isVisible()),
    );

    await admin.attemptsTo(
      Reload.thePage(),
      Click.on(RoleInList(name)),
      Click.on(Button('Editar rol')),
      Ensure.that(Button('Guardar'), isDisabled()),
      Click.on(PermissionLabel('Ver colaboradores')),
      Ensure.that(PageBody, containsText('1 cambio sin guardar')),
      Click.on(Button('Guardar')),
      Ensure.that(Toast, containsText('1 persona verá el cambio')),
      Ensure.eventually(TheRole(company.id, name), (it) =>
        it.toMatchObject({ permissions: expect.not.arrayContaining(['users.read']) }),
      ),
    );

    await person.attemptsTo(
      Reload.thePage(),
      Ensure.theUrl(/\/inicio$/),
      OpenTheMenu(),
      Ensure.that(NavLink('Inicio'), isVisible()),
      Ensure.that(NavLink('Colaboradores'), isGone()),
    );
  });

  test('los roles del sistema no se editan ni se borran; uno propio sin gente se borra', async ({ stage }) => {
    const { company, admin, api } = await aCompany(stage);
    const name = unique('Temporal');
    await api.post(`/tenants/${company.id}/roles`, { name, permissions: ['properties.read'] });

    await admin.attemptsTo(
      Visit.settings('?tab=roles&rol=cleaner'),
      Ensure.that(Section('Colaborador de limpieza'), containsText('Hace desde la app las limpiezas')),
      Ensure.that(Button('Duplicar y ajustar'), isVisible()),
      Ensure.that(Button('Editar rol'), hasCount(0)),
      Ensure.that(Button('Borrar'), hasCount(0)),
      Click.on(RoleInList(name)),
      Ensure.that(Heading(name), isVisible()),
      Click.on(Button('Borrar')),
      Click.on(Button('Borrar rol').inside(Confirmation)),
      Ensure.that(Toast, containsText(`Borraste el rol ${name}.`)),
      Reload.thePage(),
      Ensure.that(RoleInList('Supervisor'), isVisible()),
      Ensure.that(RoleInList(name), hasCount(0)),
      Ensure.eventually(TheRole(company.id, name), (it) => it.toBeUndefined()),
    );
  });
});
