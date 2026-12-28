import { expect } from '@playwright/test';
import { CallTheApi, Choose, Click, Enter, Ensure, Question, containsText, isGone, isVisible } from '@screenplay';
import { Button, Confirmation, ErrorMessage, Field, Text, test, unique } from '@support';
import { aHotel, labelOf } from './data';
import { Visit } from './tasks';
import { Card, ChannelDrawer, Combo, Cell, FeedDrawer } from './ui';

interface Feed { url: string; is_active: boolean; last_error: string | null; last_success_at: string | null }
const Feeds = Question.about('los calendarios iCal', async (actor) => (await CallTheApi.as(actor).get<{ items: Feed[] }>('/ical-feeds')).items);
const Channels = Question.about('los canales', async (actor) => (await CallTheApi.as(actor).get<{ items: { name: string; has_checkin: boolean; requires_deposit: boolean }[] }>('/channels')).items);

test.describe('Reservas · canales y calendarios', () => {
  test('se crea un canal propio y no se admite otro con el mismo nombre', async ({ stage }) => {
    const { company } = await aHotel(stage);
    const admin = await stage.signedIn(company.admin);
    const name = unique('Agencia Maya');
    stage.expectsProblem(/409|422/);

    await admin.attemptsTo(
      Visit.reservations('?tab=canales'),
      Click.on(Button('Nuevo canal')),
      Enter.theValue(name).into(Field('Nombre').inside(ChannelDrawer)),
      Click.on(Text('Pide depósito').inside(ChannelDrawer)),
      Click.on(Button('Crear canal').inside(ChannelDrawer)),
      Ensure.eventually(Channels, (it) => it.toContainEqual(expect.objectContaining({ name }))),
      Visit.reservations('?tab=canales'),
      Ensure.that(Card(name), isVisible()),
      Click.on(Button('Nuevo canal')),
      Enter.theValue(name).into(Field('Nombre').inside(ChannelDrawer)),
      Click.on(Button('Crear canal').inside(ChannelDrawer)),
      Ensure.that(Text('Ya hay un canal con ese nombre.').first(), isVisible()),
    );
  });

  test('conectar un calendario: dice dónde está el enlace en cada sitio, exige https, muestra el error de lectura, se pausa y se quita', async ({ stage }) => {
    const { company, property } = await aHotel(stage);
    const admin = await stage.signedIn(company.admin);
    const url = 'https://calendario.invalid/export.ics';
    stage.expectsProblem(/409|422/);

    await admin.attemptsTo(
      Visit.reservations('?tab=canales'),
      Ensure.that(Button('Traer reservas ahora'), isGone()),
      Click.on(Button('Agregar calendario')),
      Choose.option(labelOf(property)).from(Combo('Propiedad').inside(FeedDrawer)),
      Choose.option('Booking.com').from(Combo('Canal').inside(FeedDrawer)),
      Ensure.that(FeedDrawer, containsText('En la extranet abre Tarifas y disponibilidad.')),
      Choose.option('Airbnb').from(Combo('Canal').inside(FeedDrawer)),
      Ensure.that(FeedDrawer, containsText('Dónde está en Airbnb')),
      Enter.theValue('esto no es una dirección').into(Field('Enlace del calendario').inside(FeedDrawer)),
      Click.on(Button('Agregar').inside(FeedDrawer)),
      Ensure.that(ErrorMessage.withText('Pega la dirección https://'), isVisible()),
      Enter.theValue(url).into(Field('Enlace del calendario').inside(FeedDrawer)),
      Click.on(Button('Agregar').inside(FeedDrawer)),
      Ensure.eventually(Feeds, (it) => it.toMatchObject([{ url, is_active: true }])),
    );
    await admin.attemptsTo(
      Visit.reservations('?tab=canales'),
      Ensure.that(Cell(property.code), containsText('calendario.invalid')),
      Ensure.that(Button('Traer reservas ahora'), isVisible()),
      Click.on(Button('Sincronizar este calendario')),
      Ensure.eventually(Feeds, (it) => it.toMatchObject([{ last_success_at: null, last_error: expect.stringMatching(/\S/) }])),
      Click.on(Button('Pausar')),
      Ensure.that(Cell(property.code), containsText('En pausa')),
      Ensure.eventually(Feeds, (it) => it.toMatchObject([{ is_active: false }])),
      Click.on(Button('Quitar el calendario')),
      Click.on(Button('Quitar').inside(Confirmation)),
      Ensure.eventually(Feeds, (it) => it.toEqual([])),
      Ensure.that(Cell(property.code), isGone()),
    );
  });
});
