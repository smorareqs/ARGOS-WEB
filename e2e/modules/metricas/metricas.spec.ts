import { Choose, Click, Ensure, Enter, Interaction, Open, Reload, containsText, hasAttribute, hasCount, hasValue, isGone, isVisible } from '@screenplay';
import { Cast, ErrorMessage, Option, Row, Text, Toast, test, unique } from '@support';
import { TheCleanings, TheSavedGoals } from './questions';
import { Download, TheDownloadedFile } from './tasks';
import {
  Board, EditGoal, Export, GoalCard, GoalField, GoalPanel, Goals, GoalsTitle, Main, NewGoal, OnlyGoals, Period, Save, Summary, Table,
  TurnedOff,
} from './ui';

/** Comprueba el resumen de la cabecera contra lo que dice la API. */
const MatchesTheApi = (range: '7d' | '30d') =>
  Interaction.where('comprueba que las limpiezas coinciden con la API', async (actor) => {
    const n = await actor.asks(TheCleanings(range));
    await actor.attemptsTo(Ensure.that(Summary, containsText(new RegExp(`${n}\\s*limpiezas`))));
  });

test.describe('Métricas', () => {
  test('muestra el tablero del equipo y cambia de período', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    await ana.attemptsTo(
      Open.url('/metricas'),
      Ensure.that(Row('María Ramos'), isVisible()),
      Ensure.that(Summary, containsText('los últimos 30 días')),
      MatchesTheApi('30d'),
      Click.on(Period('7 días')),
      Ensure.theUrl(/periodo=7d/),
      Ensure.that(Summary, containsText('los últimos 7 días')),
      MatchesTheApi('7d'),
      Reload.thePage(),
      Ensure.that(Period('7 días'), hasAttribute('aria-checked', 'true')),
      Ensure.that(Summary, containsText('los últimos 7 días')),
      Click.on(Period('Este mes')),
      Ensure.that(Summary, containsText('este mes')),
      Ensure.that(Row('María Ramos'), isVisible()),
    );
  });

  test('exporta el ranking a CSV', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    await ana.attemptsTo(
      Open.url('/metricas'),
      Ensure.that(Row('María Ramos'), isVisible()),
      Download(Export),
      Ensure.eventually(TheDownloadedFile(), (it) => it.toContain('María Ramos')),
    );
  });

  test('una meta de la empresa aparece con su avance y su premio', async ({ stage }) => {
    const company = await stage.newCompany();
    const name = unique('Meta');
    await stage.apiOf(company.admin).post('/metrics/goals', {
      name, metric: 'cleanings_done', target: 10, incentive_amount: 150, applies_to: 'all',
    });
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/metricas'),
      Ensure.that(Main, containsText('Cómo va tu equipo, sin preguntar')),
      Click.on(Goals),
      Ensure.theUrl(/tab=metas/),
      Reload.thePage(),
      Ensure.that(GoalCard(name), containsText('Todo el equipo · premio: Q150')),
      Ensure.that(GoalCard(name), containsText('0/10')),
      Click.on(Board),
      Ensure.theUrl(/\/metricas$/),
    );
  });

  test('crea la primera meta de la empresa, la corrige y la desactiva', async ({ stage }) => {
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin);
    const name = unique('Meta');
    const better = unique('Meta corregida');
    await admin.attemptsTo(
      Open.url('/metricas?tab=metas'),
      Ensure.that(Main, containsText('Aún no hay metas')),
      Ensure.that(Main, containsText('Nada por aprobar.')),
      Click.on(NewGoal),
      Ensure.theUrl(/meta=nueva/),
      Enter.theValue(name).into(GoalField('Nombre')),
      Enter.theValue('25').into(GoalField('Al menos')),
      Click.on(Option('Semana').inside(GoalPanel)),
      Enter.theValue('150').into(GoalField('Premio en dinero')),
      Enter.theValue('Almuerzo').into(GoalField('Otro premio')),
      Click.on(Save('Crear meta')),
      Ensure.that(Toast, containsText('Meta creada.')),
      Ensure.that(GoalPanel, isGone()),
      Reload.thePage(),
      Ensure.that(GoalCard(name), containsText('Limpiezas hechas: al menos 25 a la semana')),
      Ensure.that(GoalCard(name), containsText('Todo el equipo · premio: Q150 · Almuerzo')),
      Ensure.eventually(TheSavedGoals(), (it) =>
        it.toMatchObject([{ title: name, metric: 'cleanings_done', target: 25, period_kind: 'weekly', applies_to: 'all', incentive_amount: 150, active: true }])),

      Click.on(EditGoal(name)),
      Ensure.that(GoalField('Nombre'), hasValue(name)),
      Enter.theValue(better).into(GoalField('Nombre')),
      Enter.theValue('30').into(GoalField('Al menos')),
      // Vaciar el dinero quita ese premio.
      Enter.theValue('').into(GoalField('Premio en dinero')),
      Click.on(Save('Guardar cambios')),
      Ensure.that(Toast, containsText('Meta actualizada.')),
      Ensure.that(GoalPanel, isGone()),
      Reload.thePage(),
      Ensure.that(GoalCard(better), containsText('0/30')),
      Ensure.that(GoalCard(better), containsText('premio: Almuerzo')),

      Click.on(EditGoal(better)),
      Click.on(Text('Meta activa').inside(GoalPanel)),
      Click.on(Save('Guardar cambios')),
      Ensure.that(Toast, containsText('Meta desactivada.')),
      Ensure.that(TurnedOff, containsText(better)),
      Ensure.that(Main, containsText('Aún no hay metas')),
      Ensure.eventually(TheSavedGoals(), (it) => it.toMatchObject([{ title: better, target: 30, active: false }])),
    );
  });

  test('una meta puede ser de una persona o de un rol', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    const api = stage.apiOf(Cast.ana);
    const staff = await api.get<{ items: { full_name: string; position: string | null; employee_code: string }[] }>('/employees', { limit: 500 });
    const maria = staff.items.find((e) => e.full_name === 'María Ramos')!;
    const forMaria = unique('Meta de María');
    const forRole = unique('Meta del rol');
    await ana.attemptsTo(
      Open.url('/metricas?tab=metas&meta=nueva'),
      Enter.theValue(forMaria).into(GoalField('Nombre')),
      Choose.option('Retrasos').from(GoalField('Qué se mide')),
      // Los retrasos se cuentan hacia abajo.
      Enter.theValue('2').into(GoalField('Como máximo')),
      Click.on(Option('Una persona').inside(GoalPanel)),
      Click.on(Save('Crear meta')),
      Ensure.that(ErrorMessage, containsText('Elige a una persona.')),
      Choose.option(`${maria.full_name} · ${maria.position || maria.employee_code}`).from(GoalField('Persona')),
      Click.on(Save('Crear meta')),
      Ensure.that(GoalCard(forMaria), containsText('Retrasos: como máximo 2 al mes')),
      Ensure.that(GoalCard(forMaria), containsText('María Ramos · premio: Reconocimiento')),

      Click.on(NewGoal),
      Enter.theValue(forRole).into(GoalField('Nombre')),
      Choose.option('Limpiezas a tiempo').from(GoalField('Qué se mide')),
      Enter.theValue('95').into(GoalField('Al menos')),
      Click.on(Option('Un rol').inside(GoalPanel)),
      Choose.option('Colaborador de limpieza').from(GoalField('Rol')),
      Click.on(Save('Crear meta')),
      Ensure.that(GoalCard(forRole), containsText('Rol: Colaborador de limpieza')),
      Ensure.that(GoalCard(forRole), containsText('/95%')),
    );
    for (const g of await api.get<{ id: string; title: string }[]>('/metrics/goals')) {
      if (g.title === forMaria || g.title === forRole) await api.patch(`/metrics/goals/${g.id}`, { active: false });
    }
  });

  test('avisa lo que falta antes de guardar una meta', async ({ stage }) => {
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/metricas?tab=metas&meta=nueva'),
      Click.on(Save('Crear meta')),
      Ensure.that(ErrorMessage.withText('Ponle un nombre de al menos 3 letras.'), isVisible()),
      Ensure.that(ErrorMessage.withText('Escribe la cifra a alcanzar.'), isVisible()),
      Enter.theValue(unique('Meta')).into(GoalField('Nombre')),
      Choose.option('Limpiezas a tiempo').from(GoalField('Qué se mide')),
      Enter.theValue('120').into(GoalField('Al menos')),
      Ensure.that(ErrorMessage, containsText('Un porcentaje no pasa de 100.')),
      Enter.theValue('90').into(GoalField('Al menos')),
      Ensure.that(ErrorMessage, isGone()),
      Enter.theValue('-5').into(GoalField('Premio en dinero')),
      Click.on(Save('Crear meta')),
      Ensure.that(ErrorMessage, containsText('Escribe un monto válido.')),
      Ensure.eventually(TheSavedGoals(), (it) => it.toHaveLength(0)),
    );
  });

  test('quien no puede exportar ni aprobar no ve esos botones', async ({ stage }) => {
    const elena = await stage.signedIn(Cast.elena);
    await elena.attemptsTo(
      Open.url('/metricas'),
      Ensure.that(Table, isVisible()),
      Ensure.that(Export, isGone()),
      Click.on(OnlyGoals),
      Ensure.that(GoalsTitle, isVisible()),
      Ensure.that(Main.withText('Aprobar '), hasCount(0)),
      Ensure.that(NewGoal, isGone()),
      // Tampoco escribiendo la dirección del formulario.
      Open.url('/metricas?tab=metas&meta=nueva'),
      Ensure.that(GoalsTitle, isVisible()),
      Ensure.that(GoalPanel, isGone()),
    );
  });

  test('un supervisor ve el tablero de su equipo', async ({ stage }) => {
    // Su rol tiene metrics.team: el menú le ofrece Métricas.
    const jorge = await stage.signedIn(Cast.jorge);
    await jorge.attemptsTo(Open.url('/metricas'), Ensure.that(Table, isVisible()), Ensure.that(Main.withText('No pudimos'), hasCount(0)));
  });
});
