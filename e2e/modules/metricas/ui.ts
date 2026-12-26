import { Target } from '@screenplay';
import { Button, Drawer, Field, Heading, Option, Tab } from '@support';

export const Summary = Target.the('resumen').by((s) => s.getByRole('list', { name: 'Resumen' }));
export const Period = (label: string) =>
  Option(label).inside(Target.the('período').by((s) => s.getByRole('radiogroup', { name: 'Período' })));
export const Board = Tab('Tablero');
export const Goals = Tab('Metas e incentivos');
/** La misma pestaña para quien no aprueba incentivos. */
export const OnlyGoals = Tab('Metas');
export const GoalCard = (name: string) => Target.the('meta').by((s) => s.getByRole('article')).withText(name);
export const GoalsTitle = Heading('Metas');
export const NewGoal = Button('Nueva meta');
export const EditGoal = (name: string) => Button(`Editar ${name}`);
export const GoalPanel = Drawer('Meta');
export const GoalField = (label: string) => Field(label).inside(GoalPanel);
export const Save = (label: string) => Button(label).inside(GoalPanel);
export const TurnedOff = Target.the('metas desactivadas').by((s) => s.getByRole('list', { name: 'Metas desactivadas' }));
export const Export = Button('Exportar');
export const Main = Target.the('la página').by((s) => s.getByRole('main'));
export const Table = Target.the('ranking').by((s) => s.getByRole('table', { name: 'Ranking del equipo' }));
