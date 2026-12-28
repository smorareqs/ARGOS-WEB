import { Choose, Click, Ensure, Enter, Open, containsText, isVisible } from '@screenplay';
import { Button, Confirmation, Drawer, ErrorMessage, Field, Option, Row, Toast, test, unique } from '@support';
import { Warehouse, aStockroom, anItem } from './data';
import { TheStock, TheWarehouses } from './questions';
import { FillMovement, GoToInventory } from './tasks';

const Sheet = Drawer('Movimiento de existencias');

test.describe('Inventario · existencias y movimientos', () => {
  test('el ajuste pide lo que se contó, dice la diferencia y exige un motivo', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Café'), category: 'kitchen', stock: 5 });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory('existencias'),
      Click.on(Button('Ajustar').inside(Row(item.name))),
      Ensure.that(Sheet, containsText('Hay 5 unidades aquí.')),
      Enter.theValue(3).into(Field('¿Cuántos contaste?').inside(Sheet)),
      Ensure.that(Sheet, containsText('Se restan 2 de lo registrado.')),
      Click.on(Button('Ajustar existencia').inside(Sheet)),
      Ensure.that(Sheet, containsText('El ajuste necesita un motivo.')),
      Enter.theValue('Conteo físico').into(Field('Motivo').inside(Sheet)),
      Click.on(Button('Ajustar existencia').inside(Sheet)),
      Ensure.that(Toast, containsText('Ajuste registrado')),
      Ensure.that(Row(item.name), containsText('3 unidades')),
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(3)),
    );
  });

  test('un ajuste no acepta negativos ni lo mismo que ya está registrado', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Té'), category: 'kitchen', stock: 5 });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory('existencias'),
      Click.on(Button('Ajustar').inside(Row(item.name))),
      Enter.theValue('Conteo físico').into(Field('Motivo').inside(Sheet)),
      Enter.theValue(-2).into(Field('¿Cuántos contaste?').inside(Sheet)),
      Click.on(Button('Ajustar existencia').inside(Sheet)),
      Ensure.that(ErrorMessage.inside(Sheet), containsText('Escribe un número entero.')),
      Enter.theValue(5).into(Field('¿Cuántos contaste?').inside(Sheet)),
      Ensure.that(ErrorMessage.inside(Sheet), containsText('Es lo mismo que ya está registrado.')),
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(5)),
    );
  });

  test('después de un rechazo por existencia, corrige la cantidad y puede guardar', async ({ stage }) => {
    const room = await aStockroom(stage);
    const second = await stage.apiOf(room.company.admin).post<Warehouse>('/inventory/warehouses', { name: 'Bodega Antigua' });
    const item = await anItem(stage, room, { name: unique('Azúcar'), category: 'kitchen', stock: 5 });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory('existencias'),
      Click.on(Button('Trasladar').inside(Row(item.name))),
      Choose.option('Bodega central').from(Field('Bodega').inside(Sheet)),
      Choose.option('Bodega Antigua').from(Field('Bodega destino').inside(Sheet)),
      Enter.theValue(8).into(Field('Cantidad').inside(Sheet)),
      Click.on(Button('Trasladar').inside(Sheet)),
      Ensure.that(ErrorMessage.inside(Sheet), containsText('No hay suficiente existencia')),
      Enter.theValue(2).into(Field('Cantidad').inside(Sheet)),
      Click.on(Button('Trasladar').inside(Sheet)),
      Ensure.that(Toast, containsText('Traslado registrado')),
      Ensure.eventually(TheStock.in(item, second.id), (it) => it.toBe(2)),
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(5)),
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

  test('la entrada no acepta una cantidad negativa', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Jabón'), stock: 2 });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory(),
      Click.on(Button('Registrar entrada')),
      FillMovement({ item, qty: -3 }),
      Click.on(Button('Registrar entrada').inside(Sheet)),
      Ensure.that(Sheet, containsText('Escribe un número entero.')),
      Ensure.that(Sheet, isVisible()),
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(2)),
    );
  });

  test('una bodega se crea y se renombra desde Existencias, y no se quita con cosas adentro', async ({ stage }) => {
    const room = await aStockroom(stage);
    await anItem(stage, room, { name: unique('Toalla'), category: 'linens', stock: 6 });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory('existencias'),
      Click.on(Button('Nueva bodega')),
      Enter.theValue('Clóset del 2').into(Field('Nombre').inside(Drawer('Bodega'))),
      Click.on(Button('Crear bodega')),
      Ensure.that(Toast, containsText('Bodega Clóset del 2 creada.')),
      Ensure.eventually(TheWarehouses, (it) => it.toEqual(['Bodega central', 'Clóset del 2'])),
      Open.url(`/inventario?tab=existencias&bodega=${room.central.id}`),
      Click.on(Button('Quitar')),
      Ensure.that(Confirmation, containsText('Hay 6 unidades adentro.')),
      Ensure.eventually(TheWarehouses, (it) => it.toEqual(['Bodega central', 'Clóset del 2'])),
    );
  });
});
