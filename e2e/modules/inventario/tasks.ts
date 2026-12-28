import { Choose, Click, Enter, Open, Task } from '@screenplay';
import { Button, Confirmation, Drawer, Field, Text } from '@support';
import { NewItem } from './ui';

export const GoToInventory = (tab?: string) => Task.where('entra a Inventario', Open.url(tab ? `/inventario?tab=${tab}` : '/inventario'));

export const AddItem = (given: { sku: string; name: string; category: string; min: number }) =>
  Task.where(
    `da de alta «${given.name}»`,
    Click.on(NewItem),
    Enter.theValue(given.sku).into(Field('Código').inside(Drawer('Nuevo artículo'))),
    Enter.theValue(given.name).into(Field('Nombre').inside(Drawer('Nuevo artículo'))),
    Click.on(Text(given.category).inside(Drawer('Nuevo artículo'))),
    Enter.theValue(given.min).into(Field('Avísame si baja de').inside(Drawer('Nuevo artículo'))),
    Click.on(Button('Crear artículo')),
  );

const Sheet = Drawer('Movimiento de existencias');

export const FillMovement = (given: { item: { sku: string; name: string }; qty: number; note?: string; noteLabel?: string }) =>
  Task.where(
    'llena el movimiento',
    Choose.option(`${given.item.sku} · ${given.item.name}`).from(Field('Artículo').inside(Sheet)),
    Enter.theValue(given.qty).into(Field('Cantidad').inside(Sheet)),
    ...(given.note ? [Enter.theValue(given.note).into(Field(given.noteLabel ?? 'Nota').inside(Sheet))] : []),
  );

export const PickReason = (reason: string, confirm: string) =>
  Task.where(
    `explica «${reason}»`,
    Click.on(Button(reason).inside(Confirmation)),
    Click.on(Button(confirm).inside(Confirmation)),
  );
