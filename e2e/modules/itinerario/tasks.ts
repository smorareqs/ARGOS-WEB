import { BrowseTheWeb, Choose, Click, Enter, Interaction, Open, Target, Task } from '@screenplay';
import { Button, Confirmation, Drawer, Field } from '@support';

export const GoToItinerary = (query = '') => Task.where('entra al Itinerario', Open.url(`/itinerario${query}`));

export const Form = Drawer('Nueva tarea');
export const Sheet = Drawer('Ficha de tarea');

/** Las opciones de persona llevan su cuenta de tareas: se eligen por su valor. */
export const ChooseValue = (value: string, target: Target) =>
  Interaction.where(`elige en ${target.description}`, async (actor) => {
    await target.resolveFor(actor).selectOption(value);
  });

export const FillNewTask = (given: { propertyId: string; start: string; end: string; assigneeId?: string; notes?: string; priority?: string }) =>
  Task.where(
    'llena la tarea nueva',
    Choose.option('Mantenimiento').from(Field('Tipo de tarea').inside(Form)),
    ChooseValue(given.propertyId, Field('Propiedad').inside(Form)),
    Enter.theValue(given.start).into(Field('Desde').inside(Form)),
    Enter.theValue(given.end).into(Field('Hasta').inside(Form)),
    ...(given.assigneeId ? [ChooseValue(given.assigneeId, Field('Asignar a').inside(Form))] : []),
    ...(given.notes ? [Enter.theValue(given.notes).into(Field('Notas para el colaborador').inside(Form))] : []),
  );

export const PickReason = (reason: string, confirm: string) =>
  Task.where(
    `explica «${reason}»`,
    Click.on(Target.the(`motivo «${reason}»`).by((s) => s.getByText(reason, { exact: true })).inside(Confirmation)),
    Click.on(Button(confirm).inside(Confirmation)),
  );

/** Arrastra un bloque a la celda `day` (0 = lunes) de la fila `row`. */
export const DragToCell = (block: Target, row: string, day: number) =>
  Interaction.where(`arrastra ${block.description} a ${row}`, async (actor) => {
    const page = BrowseTheWeb.as(actor).page;
    const grid = page.getByRole('grid');
    const headers = await grid.getByRole('rowheader').allInnerTexts();
    const index = headers.findIndex((h) => h.includes(row));
    if (index < 0) throw new Error(`No hay una fila «${row}» en el tablero.`);
    await block.resolveFor(actor).dragTo(grid.getByRole('gridcell').nth(index * 7 + day));
  });
