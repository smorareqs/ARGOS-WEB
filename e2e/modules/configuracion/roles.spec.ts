import { Choose, Click, Ensure, Enter, Open, Reload, containsText, hasCount, isChecked, isDisabled, isGone, isVisible } from '@screenplay';
import { expect } from '@playwright/test';
import { Button, Confirmation, Field, Row, Tab, Toast, test, unique } from '@support';
import { aCompany } from './data';
import { Role, TheRole, TheRoleOf } from './questions';
import { OpenTheMenu, Visit } from './tasks';
import {
  Abilities, AccessPreset, BaseRole, ModuleOfTheRole, NavLink, NewRolePanel, PeopleList, PeoplePanel, Permission, PermissionLabel, RoleInList, RoleOf, SaveBar, ScopeTile, Section,
} from './ui';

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
      Ensure.that(SaveBar, isGone()),
      Click.on(ModuleOfTheRole('Colaboradores')),
      Click.on(PermissionLabel('Ver colaboradores')),
      Ensure.that(ModuleOfTheRole('Colaboradores'), containsText('Sin acceso')),
      Ensure.that(SaveBar, containsText('Le quitas Ver colaboradores')),
      Ensure.that(SaveBar, containsText('Cambia para 1 persona.')),
      Click.on(Button('Guardar cambios')),
      Ensure.that(Toast, containsText('1 persona verá el cambio')),
      Ensure.that(SaveBar, isGone()),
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

  test('un rol que trae ARGOS se ajusta, se deshace y vuelve a como venía', async ({ stage }) => {
    const { company, admin } = await aCompany(stage);

    await admin.attemptsTo(
      Visit.settings('?tab=roles&rol=supervisor'),
      Ensure.that(Section('Supervisor'), containsText('Dirige la operación del día.')),
      Click.on(ModuleOfTheRole('Control')),
      Click.on(PermissionLabel('Ver la bitácora')),
      Click.on(Button('Guardar cambios')),
      Ensure.that(Toast, containsText('Guardamos Supervisor.')),
      Ensure.that(Section('Supervisor'), containsText('Ajustado por tu empresa.')),
      Ensure.eventually(TheRole(company.id, 'Supervisor'), (it) => it.toMatchObject({ customized: true })),
      Click.on(Button('Deshacer')),
      Ensure.that(Button('Volver a como venía'), hasCount(0)),
      Ensure.eventually(TheRole(company.id, 'Supervisor'), (it) => it.toMatchObject({ customized: false })),

      Click.on(Button('Cambiar nombre')),
      Enter.theValue('Coordinación').into(Field('Nombre')),
      Click.on(Button('Guardar')),
      Ensure.that(Section('Coordinación'), containsText('Tu empresa ajustó lo que puede hacer.')),
      Click.on(Button('Volver a como venía')),
      Ensure.that(Confirmation, containsText('Se pierde lo que ajustó tu empresa.')),
      Click.on(Button('Volver a como venía').inside(Confirmation)),
      Ensure.that(Section('Supervisor'), containsText('Dirige la operación del día.')),
      Ensure.eventually(TheRole(company.id, 'Supervisor'), (it) => it.toMatchObject({ key: 'supervisor', customized: false })),
    );
  });

  test('Administrador solo se lee y dice por qué; los de ARGOS no se borran', async ({ stage }) => {
    const { admin } = await aCompany(stage);

    await admin.attemptsTo(
      Visit.settings('?tab=roles'),
      Ensure.that(Section('Administrador'), containsText('Siempre puede todo')),
      Ensure.that(Abilities, isVisible()),
      Ensure.that(Button('Cambiar nombre'), hasCount(0)),
      Click.on(RoleInList('Supervisor')),
      Ensure.that(Button('Cambiar nombre'), isVisible()),
      Ensure.that(Button('Borrar'), hasCount(0)),
      Click.on(Button('Crear uno parecido')),
      Ensure.that(BaseRole('Supervisor'), isVisible()),
      Enter.theValue(unique('Suplente')).into(Field('Nombre').inside(NewRolePanel)),
      Click.on(Button('Crear rol').inside(NewRolePanel)),
      Ensure.that(Button('Borrar'), isVisible()),
    );
  });

  test('el tablero muestra lo que puede, y un módulo se ajusta de un toque', async ({ stage }) => {
    const { company, admin, api } = await aCompany(stage);
    const name = unique('Recepción');
    const role = await api.post<Role>(`/tenants/${company.id}/roles`, { name, permissions: ['reservations.read'] });

    await admin.attemptsTo(
      Visit.settings(`?tab=roles&rol=${role.key}`),
      Ensure.that(ModuleOfTheRole('Reservas'), containsText('1 de 9')),
      Click.on(ModuleOfTheRole('Inventario')),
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
      Ensure.that(SaveBar, containsText('Le das Ver inventario · Usar el chat interno · Chatear con huéspedes')),
      Ensure.that(SaveBar, containsText('Le quitas Ver reservas')),
      Ensure.that(SaveBar, containsText('Verá solo sus propiedades')),
      Click.on(Button('Guardar cambios')),
      Ensure.that(Toast, containsText(`Guardamos ${name}.`)),
      Ensure.eventually(TheRole(company.id, name), (it) =>
        it.toMatchObject({ scoped: true, permissions: expect.arrayContaining(['inventory.read', 'chat.internal', 'chat.guest']) }),
      ),
      Ensure.eventually(TheRole(company.id, name), (it) => it.toHaveProperty('permissions.length', 3)),
    );
  });

  test('un permiso trae los que necesita y lo dice; un rol vacío no se guarda', async ({ stage }) => {
    const { company, admin, api } = await aCompany(stage);
    const name = unique('Puerta');
    const role = await api.post<Role>(`/tenants/${company.id}/roles`, { name, permissions: ['properties.read'] });

    await admin.attemptsTo(
      Visit.settings(`?tab=roles&rol=${role.key}`),
      Click.on(ModuleOfTheRole('Reservas')),
      Click.on(PermissionLabel('Crear, editar y cancelar reservas')),
      Ensure.that(Section(name), containsText('También prendimos «Ver reservas»')),
      Ensure.that(Permission('Ver reservas'), isChecked()),
      Click.on(PermissionLabel('Ver reservas')),
      Ensure.that(Section(name), containsText('También apagamos «Crear, editar y cancelar reservas»')),
      Ensure.that(SaveBar, isGone()),
      Click.on(ModuleOfTheRole('Propiedades')),
      Click.on(AccessPreset('Nada')),
      Ensure.that(SaveBar, containsText('Déjale al menos un permiso.')),
      Ensure.that(Button('Guardar cambios'), isDisabled()),
      Click.on(Button('Descartar')),
      Ensure.that(Permission('Ver propiedades'), isChecked()),
      Ensure.that(SaveBar, isGone()),
    );
  });

  test('le da el rol a alguien sin salir de ahí, y un rol con gente no se borra', async ({ stage }) => {
    const { company, admin, api } = await aCompany(stage);
    const name = unique('Lavandería');
    const role = await api.post<Role>(`/tenants/${company.id}/roles`, { name, permissions: ['properties.read'] });
    const person = await stage.newMember(company, 'cleaner');

    await admin.attemptsTo(
      Visit.settings(`?tab=roles&rol=${role.key}`),
      Ensure.that(Section(name), containsText('Nadie lo tiene todavía')),
      Click.on(Button('Dar este rol a alguien')),
      Ensure.that(PeopleList('Dárselo a alguien más'), containsText('Hoy es Colaborador de limpieza')),
      Click.on(Button(`Dar este rol a ${person.name}`)),
      Ensure.that(Toast, containsText(`ahora es ${name}.`)),
      Ensure.that(PeopleList('Lo tienen'), containsText(person.name)),
      Ensure.eventually(TheRoleOf(company.id, person.email), (it) => it.toBe(role.key)),
      Click.on(Button('Cerrar panel').inside(PeoplePanel)),
      Ensure.that(Section(name), containsText('Lo tiene 1 persona')),

      Click.on(Button('Borrar')),
      Ensure.that(Confirmation, containsText('Dales otro rol y después lo borras.')),
      Click.on(Button('Ver quién lo tiene').inside(Confirmation)),
      Choose.option('Supervisor').from(RoleOf(person.name)),
      Ensure.that(PeopleList('Lo tienen'), containsText('Nadie todavía.')),
      Ensure.eventually(TheRoleOf(company.id, person.email), (it) => it.toBe('supervisor')),
      Click.on(Button('Cerrar panel').inside(PeoplePanel)),
      Click.on(Button('Borrar')),
      Click.on(Button('Borrar rol').inside(Confirmation)),
      Ensure.that(Toast, containsText(`Borraste el rol ${name}.`)),
      Reload.thePage(),
      Ensure.that(RoleInList('Supervisor'), isVisible()),
      Ensure.that(RoleInList(name), hasCount(0)),
      Ensure.eventually(TheRole(company.id, name), (it) => it.toBeUndefined()),
    );
  });

  test('quien solo puede editar roles entra a Configuración y cambia los que puede', async ({ stage }) => {
    const { company, api } = await aCompany(stage);
    const mine = unique('Coordina');
    const door = unique('Portería');
    const role = await api.post<Role>(`/tenants/${company.id}/roles`, { name: mine, permissions: ['roles.manage', 'properties.read', 'chat.internal'] });
    await api.post(`/tenants/${company.id}/roles`, { name: door, permissions: ['properties.read'] });
    const person = await stage.signedIn(await stage.newMember(company, role.key));

    await person.attemptsTo(
      Open.url('/inicio'),
      OpenTheMenu(),
      Click.on(NavLink('Configuración')),
      Ensure.that(Tab('Roles y permisos'), isVisible()),
      Ensure.that(Tab('Empresa'), hasCount(0)),
      Click.on(RoleInList('Supervisor')),
      Ensure.that(Section('Supervisor'), containsText('Este rol puede hacer cosas que tú no.')),
      Click.on(RoleInList(door)),
      Click.on(ModuleOfTheRole('Chat')),
      Ensure.that(Permission('Chatear con huéspedes'), isDisabled()),
      Ensure.that(Section(door), containsText('Los del candado no los puedes dar')),
      Click.on(PermissionLabel('Usar el chat interno')),
      Click.on(Button('Guardar cambios')),
      Ensure.that(Toast, containsText(`Guardamos ${door}.`)),

      Click.on(RoleInList(mine)),
      Click.on(ModuleOfTheRole('Colaboradores')),
      Click.on(PermissionLabel('Editar roles y permisos')),
      Click.on(Button('Guardar cambios')),
      Ensure.that(Confirmation, containsText('ya no podrás cambiar permisos')),
      Click.on(Button('Seguir aquí').inside(Confirmation)),
      Ensure.that(SaveBar, isVisible()),
    );
    expect((await api.get<{ items: Role[] }>(`/tenants/${company.id}/roles`)).items.find((r) => r.name === door)?.permissions).toContain('chat.internal');
  });

  test('si deja un rol a medio cambiar, avisa antes de perder los cambios', async ({ stage }) => {
    const { company, admin, api } = await aCompany(stage);
    const name = unique('Turno');
    const role = await api.post<Role>(`/tenants/${company.id}/roles`, { name, permissions: ['properties.read'] });

    await admin.attemptsTo(
      Visit.settings(`?tab=roles&rol=${role.key}`),
      Click.on(ModuleOfTheRole('Propiedades')),
      Click.on(PermissionLabel('Crear y editar propiedades')),
      Click.on(RoleInList('Supervisor')),
      Ensure.that(Confirmation, containsText(`Los cambios de ${name} se pierden.`)),
      Click.on(Button('Seguir aquí').inside(Confirmation)),
      Ensure.that(Permission('Crear y editar propiedades'), isChecked()),
      // Mirar otra pestaña no pierde nada; salir de Configuración pregunta.
      Click.on(Tab('Marca')),
      Click.on(Tab('Roles y permisos')),
      Click.on(RoleInList(name)),
      Ensure.that(SaveBar, isVisible()),
      OpenTheMenu(),
      Click.on(NavLink('Propiedades')),
      Click.on(Button('Seguir aquí').inside(Confirmation)),
      Ensure.theUrl(/\/configuracion/),
      Click.on(RoleInList('Supervisor')),
      Click.on(Button('Salir sin guardar').inside(Confirmation)),
      Ensure.that(Section('Supervisor'), containsText('Dirige la operación del día.')),
      Ensure.eventually(TheRole(company.id, name), (it) => it.toMatchObject({ permissions: ['properties.read'] })),
    );
  });

  test('desde el teléfono el módulo se abre bajo su fila y se cambia igual', async ({ stage }) => {
    const { company, api } = await aCompany(stage);
    const name = unique('Ronda');
    const role = await api.post<Role>(`/tenants/${company.id}/roles`, { name, permissions: ['properties.read'] });
    const admin = await stage.signedIn(company.admin, PHONE);

    await admin.attemptsTo(
      Visit.settings(`?tab=roles&rol=${role.key}`),
      Ensure.that(Button('Nuevo rol'), isVisible()),
      Click.on(ModuleOfTheRole('Mantenimiento')),
      Click.on(PermissionLabel('Reportar incidencias')),
      Ensure.that(ModuleOfTheRole('Mantenimiento'), containsText('1 de 5')),
      Click.on(Button('Guardar cambios')),
      Ensure.that(Toast, containsText(`Guardamos ${name}.`)),
      Ensure.eventually(TheRole(company.id, name), (it) =>
        it.toMatchObject({ permissions: expect.arrayContaining(['properties.read', 'maintenance.report']) }),
      ),
    );
  });
});
