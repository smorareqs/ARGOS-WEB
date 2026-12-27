import { Click, Ensure, Enter, Open, Reload, containsText, hasCount, hasText, isChecked, isDisabled, isGone, isVisible } from '@screenplay';
import { expect } from '@playwright/test';
import { Button, Confirmation, Field, Heading, Row, Tab, Toast, test, unique } from '@support';
import { aCompany } from './data';
import { Role, TheRole } from './questions';
import { OpenTheMenu, Visit } from './tasks';
import { Abilities, AccessPreset, BaseRole, ModuleOfTheRole, NavLink, NewRolePanel, PageBody, Permission, PermissionLabel, RoleInList, ScopeTile, Section } from './ui';

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true };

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
      Click.on(BaseRole('Supervisor')),
      Click.on(Button('Crear rol').inside(NewRolePanel)),
      Ensure.that(Toast, containsText(`Creaste el rol ${name}.`)),
      Click.on(ModuleOfTheRole('Colaboradores')),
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
      Click.on(ModuleOfTheRole('Colaboradores')),
      Click.on(PermissionLabel('Ver colaboradores')),
      Ensure.that(ModuleOfTheRole('Colaboradores'), containsText('Sin acceso')),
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

  test('el tablero muestra lo que puede y lo que no, y un módulo se ajusta de un toque', async ({ stage }) => {
    const { company, admin, api } = await aCompany(stage);
    const name = unique('Recepción');
    const role = await api.post<Role>(`/tenants/${company.id}/roles`, { name, permissions: ['reservations.read'] });

    await admin.attemptsTo(
      Visit.settings(`?tab=roles&rol=${role.key}`),
      Ensure.that(ModuleOfTheRole('Reservas'), containsText('1 de 9')),
      Ensure.that(Abilities, hasText('Ver reservas')),
      Ensure.that(Section(name), containsText('Cobrar y devolver depósitos')),
      Click.on(ModuleOfTheRole('Inventario')),
      Ensure.that(Section(name), containsText('No entra a este módulo')),
      Ensure.that(Permission('Ver inventario'), hasCount(0)),

      Click.on(Button('Editar rol')),
      Click.on(AccessPreset('Solo ver')),
      Ensure.that(Permission('Ver inventario'), isChecked()),
      Ensure.that(ModuleOfTheRole('Inventario'), containsText('1 de 4')),
      Click.on(ModuleOfTheRole('Chat')),
      Click.on(AccessPreset('Todo')),
      Ensure.that(ModuleOfTheRole('Chat'), containsText('Todo')),
      Click.on(ModuleOfTheRole('Reservas')),
      Click.on(AccessPreset('Nada')),
      Ensure.that(ModuleOfTheRole('Reservas'), containsText('Sin acceso')),
      Click.on(ScopeTile('Solo las suyas')),
      Ensure.that(Section(name), containsText('Entra a 2 de 13 módulos con 3 permisos.')),
      Ensure.that(PageBody, containsText('5 cambios sin guardar')),
      Click.on(Button('Guardar')),
      Ensure.that(Toast, containsText(`Guardamos ${name}.`)),
      Ensure.eventually(TheRole(company.id, name), (it) =>
        it.toMatchObject({ scoped: true, permissions: expect.arrayContaining(['inventory.read', 'chat.internal', 'chat.guest']) }),
      ),
      Ensure.eventually(TheRole(company.id, name), (it) => it.toHaveProperty('permissions.length', 3)),
    );
  });

  test('si deja un rol a medio editar, avisa antes de perder los cambios', async ({ stage }) => {
    const { company, admin, api } = await aCompany(stage);
    const name = unique('Turno');
    const role = await api.post<Role>(`/tenants/${company.id}/roles`, { name, permissions: ['properties.read'] });

    await admin.attemptsTo(
      Visit.settings(`?tab=roles&rol=${role.key}`),
      Click.on(Button('Editar rol')),
      Click.on(PermissionLabel('Crear y editar propiedades')),
      Click.on(RoleInList('Supervisor')),
      Ensure.that(Confirmation, containsText(`Los cambios de ${name} se pierden.`)),
      Click.on(Button('Cancelar').inside(Confirmation)),
      Ensure.that(Permission('Crear y editar propiedades'), isChecked()),
      Click.on(RoleInList('Supervisor')),
      Click.on(Button('Salir sin guardar').inside(Confirmation)),
      Ensure.that(Section('Supervisor'), containsText('Dirige la operación del día.')),
      Ensure.eventually(TheRole(company.id, name), (it) => it.toMatchObject({ permissions: ['properties.read'] })),
    );
  });

  test('desde el teléfono el módulo se abre bajo su fila y se edita igual', async ({ stage }) => {
    const { company, api } = await aCompany(stage);
    const name = unique('Ronda');
    const role = await api.post<Role>(`/tenants/${company.id}/roles`, { name, permissions: ['properties.read'] });
    const admin = await stage.signedIn(company.admin, PHONE);

    await admin.attemptsTo(
      Visit.settings(`?tab=roles&rol=${role.key}`),
      Click.on(Button('Editar rol')),
      Click.on(ModuleOfTheRole('Mantenimiento')),
      Click.on(PermissionLabel('Reportar incidencias')),
      Ensure.that(ModuleOfTheRole('Mantenimiento'), containsText('1 de 5')),
      Click.on(Button('Guardar')),
      Ensure.that(Toast, containsText(`Guardamos ${name}.`)),
      Ensure.eventually(TheRole(company.id, name), (it) =>
        it.toMatchObject({ permissions: expect.arrayContaining(['properties.read', 'maintenance.report']) }),
      ),
    );
  });
});
