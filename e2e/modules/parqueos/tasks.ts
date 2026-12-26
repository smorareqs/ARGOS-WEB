import { Click, Enter, Interaction, Open, Task } from '@screenplay';
import { Button, Field } from '@support';
import { AssignDrawer, Combo } from './ui';

export const Visit = { parking: (query = '') => Open.url(`/parqueos${query}`) };

const ChooseValue = (name: string, value: string) =>
  Interaction.where(`elige ${value} en «${name}»`, async (actor) => {
    await Combo(name).inside(AssignDrawer).resolveFor(actor).selectOption({ value });
  });

export const FillAssignment = (a: { reservation: string; spaceId: string; plate: string }) =>
  Task.where(
    `asigna la placa ${a.plate}`,
    ChooseValue('Reserva', a.reservation),
    ChooseValue('Espacio', a.spaceId),
    Enter.theValue(a.plate).into(Field('Placa').inside(AssignDrawer)),
    Click.on(Button('Asignar').inside(AssignDrawer)),
  );
