import { expect } from '@playwright/test';
import { Click, Ensure, Enter, Open, Reload, Upload, containsText, hasValue, isDisabled, isVisible } from '@screenplay';
import { Button, Tab, Toast, aPhoto, test } from '@support';
import { aCompany } from './data';
import { ThePanelColor, TheSettings } from './questions';
import { Visit } from './tasks';
import { BrandLink, ColorCode, LogoInput, PageBody } from './ui';

const ARGOS_UNCHANGED = /^(?!#7a1f3d$)/;

test.describe('Configuración: marca', () => {
  test('los colores se prueban, se guardan y pintan todo el panel', async ({ stage }) => {
    const { company, admin } = await aCompany(stage);

    await admin.attemptsTo(
      Visit.settings(),
      Click.on(Tab('Marca')),
      Ensure.theUrl(/tab=marca/),
      // Un color que no se lee no se puede guardar, y se ofrece uno que sí.
      Enter.theValue('#FFFF66').into(ColorCode('Principal')),
      Ensure.that(Button('Guardar colores'), isDisabled()),
      Ensure.that(Button(/^Usar #/), isVisible()),
      Click.on(Button('Descartar')),
      // El campo vuelve solo a su color; hasta entonces no hay dónde escribir otro.
      Ensure.that(ColorCode('Principal'), hasValue(/^(?!#FFFF66$)#[0-9a-f]{6}$/i)),
      Enter.theValue('#7A1F3D').into(ColorCode('Principal')),
      Ensure.eventually(ThePanelColor, (it) => it.toBe('#7a1f3d')),
      // Probar no guarda: al recargar vuelven los de antes.
      Reload.thePage(),
      Ensure.that(ColorCode('Principal'), isVisible()),
      Ensure.eventually(ThePanelColor, (it) => it.toMatch(ARGOS_UNCHANGED)),
      Enter.theValue('#7A1F3D').into(ColorCode('Principal')),
      Click.on(Button('Guardar colores')),
      Ensure.that(Toast, containsText('Colores guardados.')),
      Ensure.eventually(TheSettings(company.id), (it) => it.toHaveProperty('brand.primary', expect.stringMatching(/^#7a1f3d$/i))),
      Open.url('/inicio'),
      Reload.thePage(),
      Ensure.eventually(ThePanelColor, (it) => it.toBe('#7a1f3d')),
      Visit.settings('?tab=marca'),
      Click.on(Button('Volver a los colores de ARGOS')),
      Ensure.that(Toast.withText('Volviste a los colores de ARGOS.'), isVisible()),
      Ensure.eventually(ThePanelColor, (it) => it.toMatch(ARGOS_UNCHANGED)),
      Ensure.eventually(TheSettings(company.id), (it) => it.toMatchObject({ brand: null })),
    );
  });

  test('el logo horizontal se sube, sale en la barra y se puede quitar', async ({ stage }) => {
    const { company, admin } = await aCompany(stage);

    await admin.attemptsTo(
      Visit.settings('?tab=marca'),
      Ensure.that(BrandLink('ARGOS'), isVisible()),
      Upload.file({ name: 'logo.gif', mimeType: 'image/gif', buffer: aPhoto().buffer }).to(LogoInput('Subir logo horizontal')),
      Ensure.that(Toast, containsText('Sube el logo en PNG, JPG o WebP.')),
      Upload.file(aPhoto('logo.png')).to(LogoInput('Subir logo horizontal')),
      Ensure.that(Toast.withText('Logo actualizado.'), isVisible()),
      Ensure.that(BrandLink(company.name), isVisible()),
      Reload.thePage(),
      Ensure.that(BrandLink(company.name), isVisible()),
      Ensure.that(PageBody, containsText('Cambiar')),
      Ensure.eventually(TheSettings(company.id), (it) => it.toMatchObject({ wordmark_url: expect.stringContaining('http') })),
      Click.on(Button('Quitar logo horizontal')),
      Ensure.that(Toast.withText('Quitamos el logo.'), isVisible()),
      Ensure.that(BrandLink('ARGOS'), isVisible()),
      Ensure.eventually(TheSettings(company.id), (it) => it.toMatchObject({ wordmark_url: null })),
    );
  });
});
