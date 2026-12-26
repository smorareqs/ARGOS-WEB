import { CallTheApi, Click, Enter, Ensure, Open, Reload, containsText, hasAttribute, hasCount, isDisabled, isGone, isVisible } from '@screenplay';
import { Button, Cast, Confirmation, Drawer, ErrorMessage, Link, Option, Tab, Text, Toast, test, unique } from '@support';
import { aProperty, aTicket, assignee, labelOf } from './data';
import { TheTicket } from './questions';
import { AssignTo, CloseDrawer, Drag, OpenTicket, Report, Resolve, Visit } from './tasks';
import { Card, Column, Item, ReportDrawer, SearchTickets, TicketDrawer, Choice } from './ui';

test.describe('Mantenimiento · incidencias', () => {
  test('de reportarla a cerrarla: reportar con foto, asignar, iniciar, resolver con foto y costo, y cerrar', async ({ stage }) => {
    test.setTimeout(90_000);
    const ana = await stage.signedIn(Cast.ana);
    const api = CallTheApi.as(ana);
    const title = unique('Fuga en la ducha');
    const property = await aProperty(api);
    const luisId = (await assignee(api, 'Luis')).user_id;

    await ana.attemptsTo(
      Visit.maintenance(),
      Report.incident({ title, property: labelOf(property), urgency: 'Alta', photo: true }),
      Ensure.that(Toast.withText('reportada'), isVisible()),
      Ensure.that(TicketDrawer, containsText(title)),
      Ensure.that(TicketDrawer, containsText('Urgencia alta')),
      AssignTo.person(luisId, 'Lleva la llave inglesa'),
      Ensure.that(Toast.withText('Asignación guardada.'), isVisible()),
      Ensure.that(TicketDrawer, containsText('Lleva la llave inglesa')),
      CloseDrawer,
      Reload.thePage(),
      Ensure.that(Card(title).inside(Column('Asignadas')), isVisible()),
      Ensure.eventually(TheTicket(title), (it) => it.toMatchObject({ status: 'assigned', urgency: 'high', assigned_to: luisId, photos_count: 1 })),
    );

    const luis = await stage.signedIn(Cast.luis);
    await luis.attemptsTo(
      Visit.maintenance(),
      OpenTicket(title),
      Click.on(Button('Iniciar').inside(TicketDrawer)),
      Ensure.that(Toast.withText('Incidencia en curso.'), isVisible()),
      Resolve('Se cambió el empaque y se probó sin fugas', 185.5),
      Ensure.that(Toast.withText('Incidencia resuelta.'), isVisible()),
      Ensure.that(TicketDrawer, containsText('Se cambió el empaque')),
      Ensure.that(Button('Cerrar').inside(TicketDrawer), isGone()),
    );

    await ana.attemptsTo(
      Reload.thePage(),
      Ensure.that(Card(title).inside(Column('Resueltas')), isVisible()),
      OpenTicket(title),
      Ensure.that(TicketDrawer, containsText(/Q\s?185\.50/)),
      Ensure.that(Link('Abrir foto 2').inside(TicketDrawer), isVisible()),
      Click.on(Button('Cerrar').inside(TicketDrawer)),
      Ensure.that(Toast.withText('Incidencia cerrada.'), isVisible()),
      Ensure.eventually(TheTicket(title), (it) => it.toMatchObject({ status: 'closed', cost: 185.5, photos_count: 2 })),
      CloseDrawer,
      Reload.thePage(),
      Ensure.that(Card(title), isGone()),
      Click.on(Option('Tabla')),
      Ensure.that(Item(title), containsText('Cerrada')),
      Ensure.that(Item(title), containsText(/Q\s?186/)),
    );
  });

  test('rechazar pide un motivo, y una rechazada se puede reabrir', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    const ticket = await aTicket(CallTheApi.as(ana), { title: unique('Ruido extraño') });

    await ana.attemptsTo(
      Visit.maintenance(`?ver=${ticket.id}`),
      Click.on(Button('Rechazar').inside(TicketDrawer)),
      Ensure.that(Button('Rechazar').inside(Confirmation), isDisabled()),
      Click.on(Button('Está duplicada').inside(Confirmation)),
      Click.on(Button('Rechazar').inside(Confirmation)),
      Ensure.that(Toast.withText('Incidencia rechazada.'), isVisible()),
      Ensure.that(TicketDrawer, containsText('Está duplicada')),
      Ensure.eventually(TheTicket(ticket.title), (it) => it.toMatchObject({ status: 'rejected' })),
      Click.on(Button('Reabrir').inside(TicketDrawer)),
      Click.on(Button('Volvió a fallar').inside(Confirmation)),
      Click.on(Button('Reabrir').inside(Confirmation)),
      Ensure.that(Toast.withText('Incidencia reabierta.'), isVisible()),
      Ensure.eventually(TheTicket(ticket.title), (it) => it.toMatchObject({ status: 'open' })),
      Reload.thePage(),
      Ensure.that(TicketDrawer, containsText('Volvió a fallar')),
    );
  });

  test('no deja reportar sin título ni propiedad, resolver sin explicar ni asignar a nadie', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    const ticket = await aTicket(CallTheApi.as(ana));

    await ana.attemptsTo(
      Visit.maintenance(),
      Click.on(Button('Reportar incidencia')),
      Click.on(Button('Reportar').inside(ReportDrawer)),
      Ensure.that(ErrorMessage.withText('Describe el problema en una línea.'), isVisible()),
      Ensure.that(ErrorMessage.withText('Elige dónde pasa.'), isVisible()),
      Click.on(Button('Cancelar').inside(ReportDrawer)),
      Open.url(`/mantenimiento?ver=${ticket.id}`),
      Click.on(Button('Asignar').inside(TicketDrawer)),
      Ensure.that(Button('Guardar asignación').inside(TicketDrawer), isDisabled()),
      Click.on(Button('Cancelar').inside(TicketDrawer)),
      Click.on(Button('Resolver').inside(TicketDrawer)),
      Click.on(Button('Marcar resuelta').inside(TicketDrawer)),
      Ensure.that(ErrorMessage.withText('Cuéntalo en una línea.'), isVisible()),
      Ensure.eventually(TheTicket(ticket.title), (it) => it.toMatchObject({ status: 'open' })),
    );
  });

  test('el jefe de mantenimiento inicia una arrastrándola a «En curso» y la asigna', async ({ stage }) => {
    const mario = await stage.signedIn(Cast.mario);
    const api = CallTheApi.as(mario);
    const ticket = await aTicket(api, { title: unique('Bomba sin presión'), urgency: 'critical' });
    const diegoId = (await assignee(api, 'Diego')).user_id;

    await mario.attemptsTo(
      Visit.maintenance(),
      Ensure.that(Card(ticket.title).inside(Column('Nuevas')), containsText('Sin responsable')),
      Drag(Card(ticket.title), Column('En curso')),
      Ensure.that(Toast.withText('Incidencia en curso.'), isVisible()),
      Ensure.that(Card(ticket.title).inside(Column('En curso')), isVisible()),
      OpenTicket(ticket.title),
      AssignTo.person(diegoId),
      Ensure.that(Toast.withText('Asignación guardada.'), isVisible()),
      Ensure.that(TicketDrawer, containsText('Diego')),
      Ensure.eventually(TheTicket(ticket.title), (it) => it.toMatchObject({ assigned_to: diegoId })),
    );
  });

  test('tablero y tabla: la vista y la incidencia abierta viven en la URL, y se filtra por texto y urgencia', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    const api = CallTheApi.as(ana);
    const low = await aTicket(api, { title: unique('Pintura descascarada'), urgency: 'low' });
    const high = await aTicket(api, { title: unique('Corto en la cocina'), urgency: 'high' });

    await ana.attemptsTo(
      Visit.maintenance(),
      Click.on(Option('Tabla')),
      Ensure.theUrl(/vista=tabla/),
      Enter.theValue(low.title).into(SearchTickets),
      Ensure.that(Item(low.title), isVisible()),
      Ensure.that(Item(high.title), isGone()),
      Enter.theValue(`#${high.number}`).into(SearchTickets),
      Ensure.that(Item(high.title), isVisible()),
      Ensure.that(Item(low.title), isGone()),
      Enter.theValue('').into(SearchTickets),
    );
    await ana.attemptsTo(
      Reload.thePage(),
      Ensure.that(Choice('Tabla'), hasAttribute('aria-checked', 'true')),
      Click.on(Item(high.title).first()),
      Ensure.theUrl(new RegExp(`ver=${high.id}`)),
      Reload.thePage(),
      Ensure.that(TicketDrawer, containsText(high.title)),
      CloseDrawer,
      Enter.theValue('texto que nadie escribió').into(SearchTickets),
      Ensure.that(Text('Ninguna incidencia coincide con los filtros.'), isVisible()),
    );
  });

  test('limpieza puede reportar, pero no asignar, iniciar, resolver ni rechazar', async ({ stage }) => {
    const maria = await stage.signedIn(Cast.maria);
    const title = unique('Vidrio rajado');
    // Limpieza solo ve sus propiedades: reporta en la primera que la web le ofrece.
    const [mine] = (await CallTheApi.as(maria).get<{ items: { code: string; name: string }[] }>('/properties', { limit: 50 })).items;

    await maria.attemptsTo(
      Visit.maintenance(),
      Report.incident({ title, property: `${mine.code} · ${mine.name}` }),
      Ensure.that(TicketDrawer, containsText(title)),
      Ensure.that(Button(/^(Asignar|Cambiar)$/).inside(TicketDrawer), isGone()),
      Ensure.that(Button('Iniciar').inside(TicketDrawer), isGone()),
      Ensure.that(Button('Resolver').inside(TicketDrawer), isGone()),
      Ensure.that(Button('Rechazar').inside(TicketDrawer), isGone()),
      CloseDrawer,
      Click.on(Tab('Proveedores')),
      Ensure.that(Button('Nuevo proveedor'), isGone()),
      Click.on(Tab('Activos')),
      Ensure.that(Button('Nuevo activo'), isGone()),
    );
  });

  test('quien atiende no administra ni toca lo asignado a otra persona; seguridad ni siquiera entra', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    const api = CallTheApi.as(ana);
    const diego = await assignee(api, 'Diego');
    const ticket = await aTicket(api, { title: unique('Portón trabado') });
    await api.post(`/tickets/${ticket.id}/assign`, { assignee_id: diego.user_id });
    const own = await aTicket(api, { title: unique('Chapa floja') });
    await api.post(`/tickets/${own.id}/assign`, { assignee_id: (await assignee(api, 'Luis')).user_id });

    const luis = await stage.signedIn(Cast.luis);
    await luis.attemptsTo(
      Visit.maintenance(),
      Ensure.that(Card(own.title), isVisible()),
      Ensure.that(Card(ticket.title), hasCount(0)),
    );

    const sofia = await stage.signedIn(Cast.sofia);
    await sofia.attemptsTo(
      Open.url('/mantenimiento'),
      Ensure.theUrl(/\/inicio/),
      Click.on(Button('Abrir menú')),
      Ensure.that(Link('Inicio').first(), isVisible()),
      Ensure.that(Link('Mantenimiento'), isGone()),
      Ensure.that(Drawer(), isGone()),
    );
  });
});
