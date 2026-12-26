import { Choose, Click, Ensure, Enter, Open, containsText, isVisible } from '@screenplay';
import { Button, Drawer, ErrorMessage, Field, Option, Row, Toast, test, unique } from '@support';
import { Warehouse, aStockroom, anItem } from './data';
import { TheStock } from './questions';
import { FillMovement, GoToInventory } from './tasks';

const Sheet = Drawer('Movimiento de existencias');

test.describe('Inventario · existencias y movimientos', () => {
  test('el ajuste exige motivo y nunca deja la existencia en negativo', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Café'), category: 'kitchen', stock: 5 });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory('existencias'),
      Click.on(Button('Ajustar').inside(Row(item.name))),
      Enter.theValue(-8).into(Field('Cantidad').inside(Sheet)),
      Click.on(Button('Ajustar existencia').inside(Sheet)),
      Ensure.that(Sheet, containsText('El ajuste necesita un motivo.')),
      Enter.theValue('Conteo físico').into(Field('Motivo').inside(Sheet)),
      Click.on(Button('Ajustar existencia').inside(Sheet)),
      Ensure.that(ErrorMessage.inside(Sheet), containsText('No hay suficiente existencia')),
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(5)),
    );
  });

  test('después de un rechazo por existencia, corrige la cantidad y puede guardar', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Azúcar'), category: 'kitchen', stock: 5 });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory('existencias'),
      Click.on(Button('Ajustar').inside(Row(item.name))),
      Enter.theValue(-8).into(Field('Cantidad').inside(Sheet)),
      Enter.theValue('Conteo físico').into(Field('Motivo').inside(Sheet)),
      Click.on(Button('Ajustar existencia').inside(Sheet)),
      Ensure.that(ErrorMessage.inside(Sheet), containsText('No hay suficiente existencia')),
      Enter.theValue(-2).into(Field('Cantidad').inside(Sheet)),
      Click.on(Button('Ajustar existencia').inside(Sheet)),
      Ensure.that(Toast, containsText('Ajuste registrado')),
      Ensure.that(Row(item.name), containsText('3 unidades')),
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(3)),
    );
  });

  test('quitar existencia con un ajuste válido la deja como queda', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Té'), category: 'kitchen', stock: 5 });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory('existencias'),
      Click.on(Button('Ajustar').inside(Row(item.name))),
      Enter.theValue(-2).into(Field('Cantidad').inside(Sheet)),
      Enter.theValue('Conteo físico').into(Field('Motivo').inside(Sheet)),
      Click.on(Button('Ajustar existencia').inside(Sheet)),
      Ensure.that(Toast, containsText('Ajuste registrado')),
      Ensure.that(Row(item.name), containsText('3 unidades')),
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(3)),
    );
  });

  test('un traslado mueve entre bodegas sin cambiar el total, y queda en movimientos', async ({ stage }) => {
    const room = await aStockroom(stage);
    const second = await stage.apiOf(room.company.admin).post<Warehouse>('/inventory/warehouses', { name: 'Bodega Antigua' });
    const item = await anItem(stage, room, { name: unique('Sábanas'), category: 'linens', stock: 9 });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory('existencias'),
      Click.on(Button('Trasladar').inside(Row(item.name))),
      Choose.option('Bodega central').from(Field('Bodega').inside(Sheet)),
      Choose.option('Bodega Antigua').from(Field('Bodega destino').inside(Sheet)),
      Enter.theValue(4).into(Field('Cantidad').inside(Sheet)),
      Click.on(Button('Trasladar').inside(Sheet)),
      Ensure.that(Toast, containsText('Traslado registrado')),
      Ensure.eventually(TheStock.in(item, second.id), (it) => it.toBe(4)),
      Ensure.eventually(TheStock.in(item, room.central.id), (it) => it.toBe(5)),
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(9)),
      Choose.option('Bodega Antigua').from(Field('Bodega')),
      Ensure.theUrl(/bodega=/),
      Ensure.that(Row(item.name), containsText('4 unidades')),
      Open.url('/inventario?tab=movimientos'),
      Ensure.that(Row('Traslado').withText(item.name), containsText('Bodega central → Bodega Antigua')),
      Click.on(Option('Traslado')),
      Ensure.theUrl(/tipo=transfer/),
      Ensure.that(Row(item.name), containsText('Traslado')),
    );
  });

  test('la entrada exige una cantidad positiva', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Jabón'), stock: 2 });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory(),
      Click.on(Button('Registrar entrada')),
      FillMovement({ item, qty: -3 }),
      Click.on(Button('Registrar entrada').inside(Sheet)),
      Ensure.that(Sheet, containsText('Debe ser positiva.')),
      Ensure.that(Sheet, isVisible()),
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(2)),
    );
  });
});
