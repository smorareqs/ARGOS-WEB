import { Choose, Click, Ensure, Enter, Open, Reload, containsText, hasCount, isGone, isVisible } from '@screenplay';
import { Button, Cast, Drawer, ErrorMessage, Field, Heading, Link, Option, Row, Tab, Text, Toast, test, unique } from '@support';
import { aStockroom, anItem } from './data';
import { TheStock } from './questions';
import { AddItem, GoToInventory } from './tasks';
import { ItemLine, NewItem, SearchBox, Tile } from './ui';

test.describe('Inventario · artículos', () => {
  test('la administradora ve los artículos sembrados y recorre las pestañas', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    await ana.attemptsTo(
      GoToInventory(),
      Ensure.that(Heading('Inventario'), isVisible()),
      Ensure.that(ItemLine('Papel higiénico'), isVisible()),
      Click.on(Tab('Existencias')),
      Ensure.theUrl(/tab=existencias/),
      Ensure.that(Row('Papel higiénico'), isVisible()),
      Click.on(Tab('Movimientos')),
      Ensure.theUrl(/tab=movimientos/),
      Ensure.that(Row('Papel higiénico').first(), isVisible()),
      Click.on(Tab('Quién tiene qué')),
      Ensure.theUrl(/tab=custodias/),
      Click.on(Tab('Reposición')),
      Ensure.theUrl(/tab=reposicion/),
      Reload.thePage(),
      Ensure.that(Text('Solicitudes').first(), isVisible()),
      Ensure.theUrl(/tab=reposicion/),
    );
  });

  test('da de alta un artículo y queda guardado, sin repetir el código', async ({ stage }) => {
    const room = await aStockroom(stage);
    const admin = await stage.signedIn(room.company.admin);
    const name = unique('Acondicionador');
    const sku = `AC-${Date.now().toString(36).slice(-6)}`.toUpperCase();
    await admin.attemptsTo(
      GoToInventory(),
      AddItem({ sku, name, category: 'Amenidades', min: 5 }),
      Ensure.that(Toast, containsText(`Artículo ${sku} creado`)),
      Ensure.that(Drawer('Nuevo artículo'), isGone()),
      Reload.thePage(),
      Ensure.that(ItemLine(name), containsText(sku)),
      Ensure.that(ItemLine(name), containsText('Agotado')),
      AddItem({ sku, name: unique('Repetido'), category: 'Cocina', min: 0 }),
      Ensure.that(ErrorMessage.inside(Drawer('Nuevo artículo')), containsText('Ya hay un artículo con ese código')),
    );
  });

  test('tras un código repetido, lo corrige y puede crear el artículo', async ({ stage }) => {
    const room = await aStockroom(stage);
    const taken = await anItem(stage, room, { name: unique('Original') });
    const admin = await stage.signedIn(room.company.admin);
    const name = unique('Corregido');
    await admin.attemptsTo(
      GoToInventory(),
      AddItem({ sku: taken.sku, name, category: 'Amenidades', min: 0 }),
      Ensure.that(Drawer('Nuevo artículo'), containsText('Ya hay un artículo con ese código')),
      Enter.theValue(`OK-${Date.now().toString(36).slice(-6)}`).into(Field('Código')),
      Click.on(Button('Crear artículo')),
      Ensure.that(ItemLine(name), isVisible()),
    );
  });

  test('no crea un artículo sin nombre o con un código inválido', async ({ stage }) => {
    const room = await aStockroom(stage);
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory(),
      Click.on(NewItem),
      Enter.theValue('A').into(Field('Código')),
      Click.on(Button('Crear artículo')),
      Ensure.that(Drawer('Nuevo artículo'), containsText('De 2 a 12 letras, números o guiones.')),
      Ensure.that(Drawer('Nuevo artículo'), containsText('Escribe el nombre.')),
    );
  });

  test('busca y filtra por categoría, y el filtro vive en la dirección', async ({ stage }) => {
    const room = await aStockroom(stage);
    const towel = await anItem(stage, room, { name: unique('Toalla'), category: 'linens' });
    const soap = await anItem(stage, room, { name: unique('Jabón'), category: 'amenities' });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory(),
      Ensure.that(ItemLine(towel.name), isVisible()),
      Enter.theValue(soap.sku).into(SearchBox),
      Ensure.that(ItemLine(soap.name), isVisible()),
      Ensure.that(ItemLine(towel.name), isGone()),
      Enter.theValue('').into(SearchBox),
      Click.on(Option('Blancos')),
      Ensure.theUrl(/cat=linens/),
      Ensure.that(ItemLine(soap.name), isGone()),
      Reload.thePage(),
      Ensure.that(ItemLine(towel.name), isVisible()),
      Ensure.that(ItemLine(soap.name), hasCount(0)),
    );
  });

  test('avisa lo que está bajo el mínimo y deja de avisar al reponerlo', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Shampoo'), min: 10, stock: 3 });
    const admin = await stage.signedIn(room.company.admin);
    await admin.attemptsTo(
      GoToInventory(),
      Ensure.that(Tile('Bajo mínimo'), containsText(item.name)),
      Ensure.that(ItemLine(item.name), containsText('Bajo mínimo')),
      Ensure.that(ItemLine(item.name), containsText('faltan 7')),
      Click.on(Button('Registrar entrada')),
      Choose.option(`${item.sku} · ${item.name}`).from(Field('Artículo')),
      Enter.theValue(10).into(Field('Cantidad')),
      Click.on(Button('Registrar entrada').inside(Drawer('Movimiento de existencias'))),
      Ensure.that(Toast, containsText('Entrada registrada')),
      Ensure.that(ItemLine(item.name), containsText('En orden')),
      Ensure.that(Tile('Bajo mínimo'), containsText('Todo por encima del mínimo')),
      Ensure.eventually(TheStock.of(item), (it) => it.toBe(13)),
    );
  });

  test('quien limpia puede consultar pero no dar de alta ni registrar entradas', async ({ stage }) => {
    const room = await aStockroom(stage);
    const item = await anItem(stage, room, { name: unique('Cloro'), category: 'cleaning', stock: 4 });
    const cleaner = await stage.signedIn(await stage.newMember(room.company, 'cleaner', 'Limpieza'));
    await cleaner.attemptsTo(
      GoToInventory(),
      Ensure.that(ItemLine(item.name), isVisible()),
      Ensure.that(Button('Nuevo artículo'), isGone()),
      Ensure.that(Button('Registrar entrada'), isGone()),
      Open.url('/inventario?tab=existencias'),
      Ensure.that(Row(item.name), isVisible()),
      Ensure.that(Button('Ajustar'), hasCount(0)),
    );
  });

  test('sin permiso de inventario no aparece en el menú ni se entra por la dirección', async ({ stage }) => {
    const ricardo = await stage.signedIn(Cast.ricardo);
    await ricardo.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(Button('Menú de usuario'), isVisible()),
      Ensure.that(Link('Inventario'), hasCount(0)),
      Open.url('/inventario'),
      Ensure.theUrl(/\/inicio$/),
    );
  });
});
