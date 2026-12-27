import { Click, Ensure, Enter, Open, Reload, containsText, hasAttribute, isGone, isVisible } from '@screenplay';
import { Button, Cast, ErrorMessage, Field, Heading, Link, Option, Text, test, token } from '@support';
import { TheHorizontalOverflow } from './questions';
import { OpenTheDemoForm, RequestADemo } from './tasks';
import {
  Companies, DemoPanel, Footer, Header, Hero, LanguageButton, LanguageChoice, PanelScreens, PanelShot, Picture, Places, Plan, PricingHeading,
  PropertiesSlider, SectionLinks, SectionsMenuButton, SecurityHeading, SendDemo, WhyHeading, isInViewport, isLoaded,
} from './ui';

test.describe('Sitio público', () => {
  test('presenta ARGOS y sus enlaces llevan a cada sección', async ({ stage }) => {
    const visitor = await stage.visitor();
    await visitor.attemptsTo(
      Open.url('/'),
      Ensure.that(Hero, isVisible()),
      Ensure.that(PanelShot, isLoaded()),
      Click.on(Link('Seguridad').inside(SectionLinks)),
      Ensure.theUrl(/#seguridad$/),
      Ensure.that(SecurityHeading, isInViewport()),
      Click.on(Link('Precios').inside(SectionLinks)),
      Ensure.theUrl(/#precios$/),
      Ensure.that(PricingHeading, isInViewport()),
      Click.on(Link('Por qué ARGOS').inside(Footer)),
      Ensure.theUrl(/#nombre$/),
      Ensure.that(WhyHeading, isInViewport()),
      Ensure.that(Link('Operación').inside(Footer), hasAttribute('href', '/#operacion')),
    );
  });

  test('los precios cambian entre mensual y anual, y cada plan lleva a crear la cuenta con él', async ({ stage }) => {
    const visitor = await stage.visitor();
    await visitor.attemptsTo(
      Open.url('/#precios'),
      Ensure.that(Plan('Inicio'), containsText('$19')),
      Ensure.that(Plan('Operación'), containsText('$49')),
      Ensure.that(Plan('Completo'), containsText('$99')),
      Click.on(Option('Anual')),
      Ensure.that(Plan('Operación'), containsText('$490')),
      Click.on(Link('Probar el plan Inicio')),
      Ensure.theUrl(/\/registro\?plan=inicio$/),
      Ensure.that(Text(/15 días de prueba con el plan Inicio/), isVisible()),
    );
  });

  test('el control de propiedades señala el plan que alcanza', async ({ stage }) => {
    const visitor = await stage.visitor();
    await visitor.attemptsTo(
      Open.url('/#precios'),
      Ensure.that(Text('Te alcanza el plan Operación: sale en $3.50 al mes por propiedad.'), isVisible()),
      Enter.theValue(6).into(PropertiesSlider),
      Ensure.that(Text('Te alcanza el plan Inicio: sale en $3.17 al mes por propiedad.'), isVisible()),
      Enter.theValue(60).into(PropertiesSlider),
      Ensure.that(Text('Te alcanza el plan Completo, y cuesta lo mismo con 60 o con 300 propiedades.'), isVisible()),
    );
  });

  test('las fotos de la portada se pausan y las de lugares se eligen', async ({ stage }) => {
    const visitor = await stage.visitor();
    await visitor.attemptsTo(
      Open.url('/'),
      // Las pruebas corren con "reducir movimiento": la portada empieza quieta.
      Click.on(Button('Seguir pasando fotos')),
      Click.on(Button('Pausar las fotos')),
      Ensure.that(Button('Seguir pasando fotos'), isVisible()),
      Click.on(Button(/^Quebec/).inside(Places)),
      Ensure.that(Button(/^Quebec/).inside(Places), hasAttribute('aria-pressed', 'true')),
    );
  });

  test('el panel se recorre por pantallas y cada empresa muestra su marca', async ({ stage }) => {
    const visitor = await stage.visitor();
    await visitor.attemptsTo(
      Open.url('/'),
      Click.on(Button('Mantenimiento').inside(PanelScreens)),
      Ensure.that(Picture('Tablero de mantenimiento de ARGOS'), isLoaded()),
      Click.on(Button(/^Bugambilia Stays/).inside(Companies)),
      Ensure.that(Picture('El panel de Bugambilia Stays, con su logo y sus colores.'), isVisible()),
    );
  });

  test('de la portada se llega al acceso, y del acceso a crear una cuenta', async ({ stage }) => {
    const visitor = await stage.visitor();
    await visitor.attemptsTo(
      Open.url('/'),
      Click.on(Link('Iniciar sesión').inside(Header)),
      Ensure.theUrl(/\/login$/),
      Click.on(Link('Crea tu cuenta')),
      Ensure.theUrl(/\/registro$/),
      Ensure.that(Heading('Crea tu cuenta'), isVisible()),
      Open.url('/#demo'),
      Ensure.that(DemoPanel, isVisible()),
      Click.on(Button('Cancelar').inside(DemoPanel)),
      Ensure.that(DemoPanel, isGone()),
    );
  });

  test('con la sesión abierta ofrece ir a su panel', async ({ stage }) => {
    const ana = await stage.signedIn(Cast.ana);
    await ana.attemptsTo(
      Open.url('/'),
      Ensure.that(Link('Iniciar sesión').inside(Header), isGone()),
      Click.on(Link('Ir a mi panel').inside(Header)),
      Ensure.theUrl(/\/inicio$/),
    );
  });

  test('se puede leer en inglés y en francés, y recuerda la elección', async ({ stage }) => {
    const visitor = await stage.visitor();
    await visitor.attemptsTo(
      Open.url('/'),
      Click.on(LanguageButton('Español')),
      Click.on(LanguageChoice('English')),
      Ensure.that(Heading('Every property ready for the next guest.'), isVisible()),
      Reload.thePage(),
      Ensure.that(Heading('Every property ready for the next guest.'), isVisible()),
      Ensure.that(PanelShot, isLoaded()),
      Click.on(LanguageButton('English')),
      Click.on(LanguageChoice('Français')),
      Ensure.that(Heading('Chaque logement prêt pour le prochain voyageur.'), isVisible()),
      Ensure.that(PanelShot, isLoaded()),
      Click.on(LanguageButton('Français')),
      Click.on(LanguageChoice('Español')),
      Ensure.that(Heading('Cada propiedad lista para el próximo huésped.'), isVisible()),
    );
  });

  test('el formulario de demo avisa de lo que falta antes de enviar', async ({ stage }) => {
    const visitor = await stage.visitor();
    await visitor.attemptsTo(
      Open.url('/'),
      OpenTheDemoForm(),
      Click.on(SendDemo),
      Ensure.that(ErrorMessage.withText('Escribe tu nombre.'), isVisible()),
      Ensure.that(ErrorMessage.withText('Escribe el nombre de tu empresa.'), isVisible()),
      Ensure.that(ErrorMessage.withText('Escribe un correo válido'), isVisible()),
      Enter.theValue('sin-arroba').into(Field('Correo de trabajo')),
      Ensure.that(ErrorMessage.withText('Escribe un correo válido'), isVisible()),
      Enter.theValue('marta@empresa.com').into(Field('Correo de trabajo')),
      Ensure.that(ErrorMessage.withText('Escribe un correo válido'), isGone()),
    );
  });

  test('enviar la solicitud de demo confirma que la recibieron', async ({ stage }) => {
    const visitor = await stage.visitor();
    await visitor.attemptsTo(
      Open.url('/'),
      OpenTheDemoForm(),
      RequestADemo({ name: 'Marta Díaz', company: 'Casas del Lago', email: `marta.${token()}@pruebas.gt`, size: '51–200' }),
      Ensure.that(Heading('¡Gracias, Marta!'), isVisible()),
      Ensure.that(Text(/Recibimos tu solicitud para/), isVisible()),
    );
  });

  test('en un teléfono no se desborda y el menú de secciones funciona', async ({ stage }) => {
    const visitor = await stage.visitor('Visitante con teléfono', { viewport: { width: 390, height: 844 }, hasTouch: true });
    await visitor.attemptsTo(
      Open.url('/'),
      Ensure.that(Hero, isVisible()),
      Ensure.eventually(TheHorizontalOverflow(), (it) => it.toBeLessThanOrEqual(0)),
      Click.on(SectionsMenuButton),
      Click.on(Link('Seguridad').inside(SectionLinks)),
      Ensure.theUrl(/#seguridad$/),
      Ensure.that(SecurityHeading, isInViewport()),
      Ensure.eventually(TheHorizontalOverflow(), (it) => it.toBeLessThanOrEqual(0)),
      Click.on(Link('Crear cuenta').inside(Header)),
      Ensure.theUrl(/\/registro$/),
      Ensure.eventually(TheHorizontalOverflow(), (it) => it.toBeLessThanOrEqual(0)),
    );
  });
});
