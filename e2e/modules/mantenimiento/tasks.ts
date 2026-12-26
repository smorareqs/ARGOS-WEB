import { BrowseTheWeb, Click, Enter, Interaction, Open, Target, Task, Upload, Choose, Ensure, Question, isGone } from '@screenplay';
import { Button, Field, aPhoto } from '@support';
import { Card, Choice, Combo, PhotoInput, ReportDrawer, TicketDrawer } from './ui';

/** Elige en un <select> por el valor interno (sus textos llevan contadores que cambian). */
export const ChooseValue = (value: string, target: Target) =>
  Interaction.where(`elige el valor ${value} en ${target.description}`, async (actor) => {
    await target.resolveFor(actor).selectOption({ value });
  });

const TheUrl = Question.about('la dirección', async (actor) => BrowseTheWeb.as(actor).page.url());

export const Visit = {
  maintenance: (query = '') => Open.url(`/mantenimiento${query}`),
};

export const Report = {
  incident: (data: { title: string; property: string; urgency?: string; detail?: string; photo?: boolean }) =>
    Task.where(
      `reporta la incidencia «${data.title}»`,
      Click.on(Button('Reportar incidencia')),
      Enter.theValue(data.title).into(Field('Qué pasa').inside(ReportDrawer)),
      Choose.option(data.property).from(Combo('Propiedad').inside(ReportDrawer)),
      Click.on(Choice(data.urgency ?? 'Media').inside(ReportDrawer)),
      Enter.theValue(data.detail ?? 'Detalle de la prueba').into(Field('Detalle').inside(ReportDrawer)),
      ...(data.photo ? [Upload.file(aPhoto()).to(PhotoInput.inside(ReportDrawer))] : []),
      Click.on(Button('Reportar').inside(ReportDrawer)),
    ),
};

export const OpenTicket = (title: string) => Task.where(`abre la incidencia «${title}»`, Click.on(Card(title)));

export const AssignTo = {
  person: (userId: string, note?: string) =>
    Task.where(
      'asigna la incidencia a una persona',
      Click.on(Button(/^(Asignar|Cambiar)$/).inside(TicketDrawer)),
      ChooseValue(userId, Combo('Colaborador').inside(TicketDrawer)),
      ...(note ? [Enter.theValue(note).into(Field('Nota para quien la atiende').inside(TicketDrawer))] : []),
      Click.on(Button('Guardar asignación').inside(TicketDrawer)),
    ),
};

export const Resolve = (done: string, cost?: number) =>
  Task.where(
    'resuelve la incidencia',
    Click.on(Button('Resolver').inside(TicketDrawer)),
    Enter.theValue(done).into(Field('Qué se hizo').inside(TicketDrawer)),
    ...(cost === undefined ? [] : [Enter.theValue(cost).into(Field('Costo (Q)').inside(TicketDrawer))]),
    Upload.file(aPhoto('solucion.png')).to(PhotoInput.inside(TicketDrawer)),
    Click.on(Button('Marcar resuelta').inside(TicketDrawer)),
  );

/** Arrastra una tarjeta del tablero a otra columna. */
export const Drag = (card: Target, column: Target) =>
  Interaction.where(`arrastra ${card.description} a ${column.description}`, async (actor) => {
    // Cerca de la cabecera: el centro de una columna larga queda fuera de la pantalla.
    await card.resolveFor(actor).dragTo(column.resolveFor(actor), { targetPosition: { x: 60, y: 20 } });
  });

/** Cierra la ficha de la incidencia y espera a que la URL deje de señalarla. */
export const CloseDrawer = Task.where(
  'cierra la ficha',
  Click.on(Button('Cerrar panel').inside(TicketDrawer)),
  Ensure.that(TicketDrawer, isGone()),
  Ensure.eventually(TheUrl, (it) => it.not.toContain('ver=')),
);

export const SeeThePage = Interaction.where('espera a que cargue Mantenimiento', async (actor) => {
  await BrowseTheWeb.as(actor).page.getByRole('tab', { name: /Incidencias/ }).waitFor();
});
