import { expect } from '@playwright/test';
import { Expectation, Target } from '@screenplay';
import { Button, Drawer, Heading } from '@support';

export const Hero = Heading(/Cada propiedad lista para el próximo huésped\.|Every property ready for the next guest\.|Chaque logement prêt/);
export const SecurityHeading = Heading('Tu información, bajo llave.');
export const WhyHeading = Heading('El guardián que nunca descuida lo que se le confía.');

export const Header = Target.the('cabecera del sitio').by((s) => s.getByRole('banner'));
export const Footer = Target.the('pie del sitio').by((s) => s.getByRole('contentinfo'));
export const SectionLinks = Target.the('secciones').by((s) => s.getByRole('navigation', { name: 'Secciones' }));
export const SectionsMenuButton = Button('Secciones');

export const RequestDemo = Button('Solicitar una demo').first();
export const DemoPanel = Drawer('Solicitar una demo');
export const SendDemo = Button('Solicitar demo').inside(DemoPanel);

export const LanguageButton = (current: string) =>
  Target.the(`selector de idioma (${current})`).by((s) =>
    s.getByRole('button', { name: new RegExp(`: ${current}$`) }),
  );
export const LanguageChoice = (label: string) =>
  Target.the(`idioma «${label}»`).by((s) => s.getByRole('menuitemradio', { name: label, exact: true }));

/** La captura del panel que muestra el sitio. */
export const PanelShot = Target.the('captura del panel').by((s) =>
  s.getByRole('img', { name: /^(Pantalla de inicio|The ARGOS|Screenshot|Home screen|Écran|Capture)/i }),
);

export const isInViewport = (): Expectation => ({
  description: 'queda a la vista',
  check: (l) => expect(l).toBeInViewport(),
});

export const isLoaded = (): Expectation => ({
  description: 'cargó su imagen',
  check: async (l) => {
    await l.scrollIntoViewIfNeeded();
    await expect.poll(() => l.evaluate((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0)).toBe(true);
  },
});
