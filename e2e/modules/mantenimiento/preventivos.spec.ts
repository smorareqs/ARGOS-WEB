import { CallTheApi, Click, Enter, Ensure, Reload, containsText, isGone, isVisible } from '@screenplay';
import { Button, Cast, ErrorMessage, Field, Text, Toast, dayFromToday, test, unique } from '@support';
import { aProperty, aTicket, anAsset, assignee } from './data';
import { ThePlan, TheTicket } from './questions';
import { ChooseValue, Drag, Visit } from './tasks';
import { Card, Choice, Combo, Item, ScheduleDrawer, ScheduleTray, TicketDrawer } from './ui';

test.describe('Mantenimiento · preventivos y cronograma', () => {
  test('se crea un preventivo desde cero, aparece en «Lo que toca» y se puede pausar', async ({ stage }) => {
    const mario = await stage.signedIn(Cast.mario);
    const api = CallTheApi.as(mario);
    const asset = await anAsset(api);
    const property = await aProperty(api);
    const name = unique('Limpieza de filtros');

    await mario.attemptsTo(
      Visit.maintenance('?tab=preventivos'),
      Click.on(Button('Nuevo preventivo')),
      Click.on(Button('Crear preventivo')),
      Ensure.that(ErrorMessage.withText('Elige el activo.'), isVisible()),
      Ensure.that(ErrorMessage.withText('Ponle un nombre.'), isVisible()),
    );
    await mario.attemptsTo(
      ChooseValue(asset.id, Combo('Activo')),
      Enter.theValue(name).into(Field('Qué se hace')),
      Enter.theValue(45).into(Field('Días entre cada uno')),
      Enter.theValue(dayFromToday(30)).into(Field('Toca el')),
      Click.on(Button('Crear preventivo')),
      Ensure.that(Toast.withText('Preventivo creado.'), isVisible()),
      Ensure.eventually(ThePlan(name), (it) => it.toMatchObject({ asset_id: asset.id, frequency_days: 45, is_active: true })),
      Reload.thePage(),
      Ensure.that(Item(name), containsText(property.code)),
      Click.on(Card(name)),
      Click.on(Text('Activo (si lo pausas, deja de crear incidencias)')),
      Click.on(Button('Guardar cambios')),
      Ensure.that(Toast.withText('Preventivo guardado.'), isVisible()),
      Ensure.eventually(ThePlan(name), (it) => it.toMatchObject({ is_active: false })),
    );
  });

  test('una incidencia sin programar se le pone día desde la bandeja, y se le puede quitar', async ({ stage }) => {
    const mario = await stage.signedIn(Cast.mario);
    const api = CallTheApi.as(mario);
    const ticket = await aTicket(api, { title: unique('Gotera en el techo') });
    const diego = await assignee(api, 'Diego');
    const day = dayFromToday(0);

    await mario.attemptsTo(
      Visit.maintenance('?tab=cronograma'),
      Click.on(Button('Programar').inside(Item(ticket.title).inside(ScheduleTray))),
      ChooseValue(diego.user_id, Combo('Quién va').inside(ScheduleDrawer)),
      Click.on(Button('Hoy').inside(ScheduleDrawer)),
      Click.on(Button('Programar').inside(ScheduleDrawer)),
      Ensure.that(Toast.withText(`#${ticket.number} quedó para el`), isVisible()),
      Ensure.eventually(TheTicket(ticket.title), (it) => it.toMatchObject({ scheduled_for: day, assigned_to: diego.user_id })),
      Ensure.that(ScheduleDrawer, isGone()),
      Reload.thePage(),
      Ensure.that(Item(ticket.title).inside(ScheduleTray), isGone()),
      // Una incidencia con día se saca del cronograma arrastrándola a la bandeja.
      Drag(Card(ticket.title), ScheduleTray),
    );
    await mario.attemptsTo(
      Ensure.that(Toast.withText('Sin programar'), isVisible()),
      Ensure.eventually(TheTicket(ticket.title), (it) => it.toMatchObject({ scheduled_for: null })),
      Reload.thePage(),
      Ensure.that(Item(ticket.title).inside(ScheduleTray), isVisible()),
      Click.on(Choice('Mes')),
      Ensure.that(Button('Mes siguiente'), isVisible()),
      Click.on(Choice('Semana')),
      Click.on(Button('Semana siguiente')),
      Click.on(Button('Hoy')),
      Ensure.that(Item(ticket.title).inside(ScheduleTray), isVisible()),
    );
  });

  test('una incidencia con día se reprograma desde su ficha, sin arrastrar', async ({ stage }) => {
    const mario = await stage.signedIn(Cast.mario);
    const api = CallTheApi.as(mario);
    const ticket = await aTicket(api, { title: unique('Chapa trabada') });

    await mario.attemptsTo(
      Visit.maintenance(`?ver=${ticket.id}`),
      Click.on(Button('Programar').inside(TicketDrawer)),
      Click.on(Button('Hoy').inside(ScheduleDrawer)),
      Click.on(Button('Programar').inside(ScheduleDrawer)),
      Ensure.eventually(TheTicket(ticket.title), (it) => it.toMatchObject({ scheduled_for: dayFromToday(0) })),
      Visit.maintenance(`?ver=${ticket.id}`),
      Click.on(Button('Reprogramar').inside(TicketDrawer)),
      Enter.theValue(dayFromToday(3)).into(Field('Día').inside(ScheduleDrawer)),
      Click.on(Button('Guardar').inside(ScheduleDrawer)),
      Ensure.eventually(TheTicket(ticket.title), (it) => it.toMatchObject({ scheduled_for: dayFromToday(3) })),
    );
  });
});
