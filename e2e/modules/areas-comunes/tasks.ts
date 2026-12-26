import { Choose, Click, Enter, Interaction, Open, Task } from '@screenplay';
import { Button, Field, dayFromToday } from '@support';
import { BookDrawer, Combo } from './ui';

export const Visit = { sharedAreas: (query = '') => Open.url(`/areas-comunes${query}`) };

/** Elige el día por su valor (la etiqueta cambia según el día de la semana). */
const ChooseDay = (day: number) =>
  Interaction.where(`elige el día +${day}`, async (actor) => {
    await Combo('Día').inside(BookDrawer).resolveFor(actor).selectOption({ value: dayFromToday(day) });
  });

export const FillBooking = (b: { day?: number; start: string; guest: string; people: number }) =>
  Task.where(
    `llena la reserva del área a las ${b.start}`,
    ChooseDay(b.day ?? 1),
    Choose.option(`${b.start} – ${String(Number(b.start.slice(0, 2)) + 1).padStart(2, '0')}:00`).from(Combo('Hora').inside(BookDrawer)),
    Choose.option(b.guest).from(Combo('Huésped').inside(BookDrawer)),
    Enter.theValue(b.people).into(Field('Personas').inside(BookDrawer)),
    Click.on(Button('Reservar').inside(BookDrawer)),
  );
