import { Click, Enter, Ensure, Reload, containsText, isGone, isVisible } from '@screenplay';
import { Button, Cast, ErrorMessage, Field, Heading, Tab, Text, Toast, test, unique } from '@support';
import { TheVendor } from './questions';
import { Visit } from './tasks';
import { Card, VendorDrawer } from './ui';

test.describe('Mantenimiento · proveedores e indicadores', () => {
  test('alta, nombre repetido, edición y desactivación de un proveedor', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    const name = unique('Plomería Centro');
    stage.expectsProblem(/409/);

    await ana.attemptsTo(
      Visit.maintenance('?tab=proveedores'),
      Click.on(Button('Nuevo proveedor')),
      Click.on(Button('Dar de alta')),
      Ensure.that(ErrorMessage.withText('Escribe el nombre del proveedor.'), isVisible()),
      Enter.theValue(name).into(Field('Nombre')),
      Enter.theValue('Plomería').into(Field('Especialidad')),
      Enter.theValue('5555-0101').into(Field('Teléfono')),
      Click.on(Button('Dar de alta')),
      Ensure.that(Toast.withText('Proveedor dado de alta.'), isVisible()),
      Ensure.eventually(TheVendor(name), (it) => it.toMatchObject({ phone: '5555-0101', is_active: true })),
      Visit.maintenance('?tab=proveedores'),
      Click.on(Button('Nuevo proveedor')),
      Enter.theValue(name).into(Field('Nombre')),
      Click.on(Button('Dar de alta')),
      Ensure.that(Text('Ya hay un proveedor con ese nombre.').first(), isVisible()),
      Visit.maintenance('?tab=proveedores'),
      Click.on(Card(name)),
      Click.on(Button('Editar').inside(VendorDrawer)),
      Enter.theValue('5555-0202').into(Field('Teléfono')),
      Click.on(Button('Guardar cambios')),
      Ensure.that(Toast.withText('Proveedor guardado.'), isVisible()),
      Visit.maintenance('?tab=proveedores'),
      Ensure.that(Card(name), containsText('5555-0202')),
      Click.on(Card(name)),
      Click.on(Button('Desactivar').inside(VendorDrawer)),
      Ensure.eventually(TheVendor(name), (it) => it.toMatchObject({ is_active: false })),
      Visit.maintenance('?tab=proveedores'),
      Ensure.that(Card(name), containsText('Inactivo')),
    );
  });

  test('los indicadores cargan con datos, y el proveedor nuevo no se le ofrece a quien solo atiende', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    await ana.attemptsTo(
      Visit.maintenance(),
      Click.on(Tab('Indicadores')),
      Ensure.theUrl(/tab=indicadores/),
      Reload.thePage(),
      Ensure.that(Heading('Abiertas por lugar'), isVisible()),
      Ensure.that(Heading('Gasto por categoría'), isVisible()),
      Ensure.that(Text('Preventivos vencidos'), isVisible()),
    );

    const luis = await stage.signedIn(Cast.luis);
    await luis.attemptsTo(
      Visit.maintenance('?tab=proveedores'),
      Ensure.that(Tab('Proveedores'), isVisible()),
      Ensure.that(Button('Nuevo proveedor'), isGone()),
      Ensure.that(Button('Nuevo activo'), isGone()),
    );
  });
});
