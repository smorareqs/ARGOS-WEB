import { Target } from '@screenplay';

export const Card = (text: string) => Target.the('tarjeta').by((s) => s.getByRole('article')).withText(text);

/** Fila de la lista de períodos de nómina. */
export const PeriodRow = (name: string) => Target.the('período').by((s) => s.getByRole('button')).withText(name);

/** Celda del mes de asistencia: «Nombre, AAAA-MM-DD: 8 horas». */
export const DayHours = (name: string, date: string) =>
  Target.the(`horas de ${name} el ${date}`).by((s) => s.getByRole('button', { name: new RegExp(`^${name}, ${date}: `) }));

/** Celda del cuadro de turnos: «Nombre, lun 5: …». */
export const PlanCell = (name: string, date: string) =>
  Target.the(`día ${date} de ${name}`).by((s) => s.getByRole('button', { name: new RegExp(`^${name}, \\S+ ${Number(date.slice(8))}:`) }));

export const Checkbox = (name: string) => Target.the(`casilla «${name}»`).by((s) => s.getByRole('checkbox', { name }));

export const Choice = (name: string | RegExp) => Target.the(`valor «${name}»`).by((s) => s.getByRole('radio', { name }));

export const FileInput = Target.the('selector de archivos').by((s) => s.locator('input[type="file"]'));

/** Pregunta del formulario de evaluación. */
export const Question = (label: string) => Target.the(`pregunta «${label}»`).by((s) => s.getByRole('group', { name: label }));
