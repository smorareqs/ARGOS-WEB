import { expect } from '@playwright/test';
import { Click, Ensure, Enter, Open, Question, Reload, containsText, hasCount, hasText, hasValue, isGone, isVisible } from '@screenplay';
import { Button, Cast, Drawer, Heading, Link, Option, Text, Toast, aPdf, aPhoto, test, unique } from '@support';
import { GuestStay, aGuestStay, aTeam } from './data';
import { giveStaffRecord } from './members';
import { Attach, GoToChat, OpenChatWith, Say, SayWithEnter, StartConversation, StopRefreshingMessages, arrivesWith } from './tasks';
import {
  ChatNavLink, MenuHome, Composer, ContextPanel, Conversation, ConversationList, NewConversationPanel, NewReply, PendingFiles, Person, PhotoViewer, Photos,
  QuickReply, QuickRepliesPanel, RemoveReply, SearchBox, Thread,
} from './ui';

test.describe('Chat del equipo', () => {
  test('dos personas conversan y cada una recibe lo de la otra sin recargar', async ({ stage }) => {
    test.setTimeout(120_000);
    const { boss, cleaner } = await aTeam(stage);
    const admin = await stage.signedIn(boss);
    const worker = await stage.signedIn(cleaner);
    const question = unique('Puedes pasar por la 504');
    const answer = unique('Voy para alla');

    await worker.attemptsTo(GoToChat.team(), Ensure.that(Text('No hay conversaciones aquí.'), isVisible()));
    await admin.attemptsTo(
      GoToChat.team(),
      StartConversation.with(cleaner.name),
      Ensure.theUrl(/[?&]c=/),
      Say(question),
      Ensure.that(Thread, containsText(question)),
      Ensure.that(Composer, hasValue('')),
    );
    await worker.attemptsTo(
      Ensure.that(ConversationList, arrivesWith(question)),
      Ensure.that(Conversation(boss.name), hasText(new RegExp(`${question}\\s*1\\s*$`))),
      Ensure.that(Text('1 mensaje sin leer'), isVisible()),
      OpenChatWith(boss.name),
      Ensure.that(Thread, containsText(question)),
      Ensure.that(Text('1 mensaje sin leer'), isGone()),
      Reload.thePage(),
      Ensure.that(Thread, containsText(question)),
      Ensure.that(Text('1 mensaje sin leer'), isGone()),
      Say(answer),
    );
    await admin.attemptsTo(Ensure.that(Thread, arrivesWith(answer)));
  });

  test('quien es de limpieza puede empezar una conversación', async ({ stage }) => {
    const { boss, cleaner } = await aTeam(stage);
    const worker = await stage.signedIn(cleaner);
    const message = unique('Se acabo el jabon');
    await worker.attemptsTo(
      GoToChat.team(),
      StartConversation.with(boss.name),
      Say(message),
      Ensure.that(Thread, containsText(message)),
    );
  });

  test('se puede escribir a una persona invitada aunque no tenga ficha laboral', async ({ stage }) => {
    const company = await stage.newCompany();
    const invited = await stage.newMember(company, 'supervisor', 'Supervisora');
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      GoToChat.team(),
      Click.on(Button('Nueva conversación')),
      Ensure.that(Person(invited.name).inside(NewConversationPanel), isVisible()),
    );
  });

  test('arma un grupo con nombre y lo encuentra con el buscador', async ({ stage }) => {
    const { company, boss, cleaner } = await aTeam(stage);
    const guard = await stage.newMember(company, 'security', 'Seguridad');
    await giveStaffRecord(stage, company, guard.email);
    const admin = await stage.signedIn(boss);
    const group = unique('Turno noche');
    await admin.attemptsTo(
      GoToChat.team(),
      StartConversation.group(group, cleaner.name, guard.name),
      Ensure.that(Conversation(group), isVisible()),
      Ensure.that(Thread, containsText('Limpieza')),
      Ensure.that(Thread, containsText('Seguridad')),
      StartConversation.with(cleaner.name),
      Ensure.that(Conversation(cleaner.name), isVisible()),
    );
    await admin.attemptsTo(
      Open.url('/chat?tipo=equipo'),
      Ensure.that(Conversation(group), isVisible()),
    );
    const worker = await stage.signedIn(cleaner);
    await worker.attemptsTo(GoToChat.team(), Ensure.that(Conversation(group), isVisible()));
    await admin.attemptsTo(
      Enter.theValue(group.slice(-6).toUpperCase()).into(SearchBox),
      Ensure.that(Conversation(group), isVisible()),
      Ensure.that(Conversation(cleaner.name), isGone()),
      Enter.theValue('nada de nada').into(SearchBox),
      Ensure.that(Text('No hay conversaciones aquí.'), isVisible()),
    );
  });

  test('escribe varios renglones y manda con Enter', async ({ stage }) => {
    const { boss, cleaner } = await aTeam(stage);
    const admin = await stage.signedIn(boss);
    const first = unique('Primer renglon');
    const second = unique('Segundo renglon');
    await admin.attemptsTo(
      GoToChat.team(),
      StartConversation.with(cleaner.name),
      SayWithEnter(first, second),
      Ensure.that(Thread, containsText(first)),
      Ensure.that(Composer, hasValue('')),
      Reload.thePage(),
      Ensure.that(Thread, containsText(new RegExp(`${first}\\s+${second}`))),
    );
  });

  test('manda una foto, la otra persona la ve y la abre; lo que no es foto se rechaza', async ({ stage }) => {
    const { boss, cleaner } = await aTeam(stage);
    const admin = await stage.signedIn(boss);
    const caption = unique('Asi quedo la sala');
    await admin.attemptsTo(
      GoToChat.team(),
      StartConversation.with(cleaner.name),
      Attach(aPdf('contrato.pdf')),
      Ensure.that(Toast.withText('contrato.pdf'), containsText('solo fotos')),
      Ensure.that(PendingFiles, isGone()),
      Attach({ name: 'recorrido.mp4', mimeType: 'video/mp4', buffer: Buffer.from('video') }),
      Click.on(Button('Enviar')),
      Ensure.that(Toast.withText('videos'), containsText('Los videos todavía no se pueden enviar')),
      Click.on(Button('Quitar recorrido.mp4')),
      Ensure.that(PendingFiles, isGone()),
      Attach(aPhoto('sala.png')),
      Say(caption),
      Ensure.that(Photos, hasCount(1)),
      Ensure.that(PendingFiles, isGone()),
    );
    const worker = await stage.signedIn(cleaner);
    await worker.attemptsTo(
      GoToChat.team(),
      OpenChatWith(boss.name),
      Ensure.that(Thread, containsText(caption)),
      Click.on(Photos),
      Ensure.that(PhotoViewer, isVisible()),
      Click.on(Button('Cerrar').inside(PhotoViewer)),
      Ensure.that(PhotoViewer, isGone()),
    );
  });

  test('al mandar dos fotos con un texto, quien las manda ve las tres cosas enseguida', async ({ stage }) => {
    const { boss, cleaner } = await aTeam(stage);
    const admin = await stage.signedIn(boss);
    const caption = unique('Antes y despues');
    await admin.attemptsTo(
      GoToChat.team(),
      StartConversation.with(cleaner.name),
      Ensure.that(Thread, containsText('Todavía no hay mensajes')),
      StopRefreshingMessages(),
      Attach(aPhoto('antes.png'), aPhoto('despues.png')),
      Say(caption),
      Ensure.that(Composer, hasValue('')),
      Ensure.that(Photos, hasCount(2)),
      Ensure.that(Thread, containsText(caption)),
    );
  });

  test('las respuestas rápidas llenan la caja y cada quien las edita', async ({ stage }) => {
    const { boss, cleaner } = await aTeam(stage);
    const admin = await stage.signedIn(boss);
    const mine = unique('Ya subo');
    const starter = 'Ya va alguien en camino a revisarlo.';
    await admin.attemptsTo(
      GoToChat.team(),
      StartConversation.with(cleaner.name),
      Click.on(QuickReply(starter)),
      Ensure.that(Composer, hasValue(starter)),
      Click.on(Button('Editar')),
      Enter.theValue(mine).into(NewReply.inside(QuickRepliesPanel)),
      Click.on(Button('Agregar').inside(QuickRepliesPanel)),
      Ensure.that(RemoveReply(mine), isVisible()),
      Reload.thePage(),
      Click.on(QuickReply(mine)),
      Ensure.that(Composer, hasValue(mine)),
      Click.on(Button('Editar')),
      Click.on(RemoveReply(mine)),
      Ensure.that(RemoveReply(mine), isGone()),
      Reload.thePage(),
      Ensure.that(QuickReply(starter), isVisible()),
      Ensure.that(QuickReply(mine), isGone()),
    );
  });

  test('el propietario no tiene chat: ni en el menú, ni por la dirección, ni por la API', async ({ stage }) => {
    const owner = await stage.signedIn(Cast.ricardo);
    await owner.attemptsTo(
      Open.url('/inicio'),
      Ensure.that(Heading(/./).first(), isVisible()),
      Click.on(Button('Abrir menú')),
      Ensure.that(MenuHome, isVisible()),
      Ensure.that(ChatNavLink, isGone()),
      Open.url('/chat'),
      Ensure.theUrl(/\/inicio$/),
      Ensure.that(Toast, containsText('No tienes acceso')),
    );
    await expectForbidden(stage.apiOf(Cast.ricardo).get('/chat/conversations', { kind: 'internal' }));
  });
});

test.describe('Chat con huéspedes', () => {
  test.use({ viewport: { width: 1600, height: 900 } });

  test('llega el mensaje del huésped en vivo, con su reserva al lado, y la respuesta le llega', async ({ stage }) => {
    test.setTimeout(120_000);
    const company = await stage.newCompany();
    const admin = await stage.signedIn(company.admin, { viewport: { width: 1600, height: 900 } });
    await admin.attemptsTo(GoToChat.guests(), Ensure.that(Text('No hay conversaciones aquí.'), isVisible()));

    const stay = await aGuestStay(stage, company);
    const question = unique('Me dejan dos toallas');
    await stay.writes(question);
    const reply = unique('Claro en la tarde');
    await admin.attemptsTo(
      Ensure.that(ConversationList, arrivesWith(question)),
      Ensure.that(Conversation(stay.guestName), containsText(`${stay.propertyCode} · ${stay.reservationCode}`)),
      OpenChatWith(stay.guestName),
      Ensure.that(Thread, containsText(question)),
      Ensure.that(ContextPanel, containsText(stay.reservationCode)),
      Ensure.that(ContextPanel, containsText(`${stay.propertyCode} · ${stay.propertyName}`)),
      Say(reply),
      Ensure.that(Thread, containsText(reply)),
      Ensure.eventually(guestMessages(stay), (it) => it.toContain(reply)),
    );

    const followUp = unique('Muchas gracias');
    await stay.writes(followUp);
    await admin.attemptsTo(
      Ensure.that(Thread, arrivesWith(followUp)),
      Enter.theValue(stay.reservationCode.toLowerCase()).into(SearchBox),
      Ensure.that(Conversation(stay.guestName), isVisible()),
      Enter.theValue('no existe').into(SearchBox),
      Ensure.that(Conversation(stay.guestName), isGone()),
      Enter.theValue('').into(SearchBox),
      Click.on(Link('Abrir la reserva')),
      Ensure.theUrl(new RegExp(`/reservas\\?ver=${stay.reservationCode}`)),
      Ensure.that(Drawer('Reserva'), containsText(stay.guestName)),
    );
    await stay.close();
  });

  test('una empresa sin el módulo de chat con huéspedes solo ve el del equipo', async ({ stage }) => {
    const company = await stage.newCompany({ guest_chat: false });
    const admin = await stage.signedIn(company.admin);
    await admin.attemptsTo(
      Open.url('/chat?c=&tipo='),
      Ensure.that(Option('Equipo'), isVisible()),
      Ensure.that(Option('Huéspedes'), isGone()),
    );
  });
});

const guestMessages = (stay: GuestStay) => Question.about('lo que el huésped lee en su app', () => stay.reads());

async function expectForbidden(call: Promise<unknown>): Promise<void> {
  await expect(call).rejects.toMatchObject({ status: 403 });
}
