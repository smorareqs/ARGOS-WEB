import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/i18n/language.service';
import { LANG, LANGS, tr } from '../../../../core/i18n/i18n';
import { SessionStore } from '../../../../core/store/session.store';
import { FlagComponent } from '../../../../shared/atoms/flag/flag.component';
import { LogoComponent } from '../../../../shared/atoms/logo/logo.component';
import { PhotoComponent } from '../../../../shared/atoms/photo/photo.component';
import { DrawerComponent } from '../../../../shared/organisms/drawer/drawer.component';
import { PHOTOS, PHOTO_CREDITS } from '../../../../shared/media/photos';
import { BrandPreviewComponent } from '../../components/brand-preview/brand-preview.component';
import { DemoRequestComponent } from '../../components/demo-request/demo-request.component';
import { FaqComponent } from '../../components/faq/faq.component';
import { FourHoursComponent } from '../../components/four-hours/four-hours.component';
import { GrecaComponent } from '../../components/greca/greca.component';
import { LandingHeaderComponent } from '../../components/landing-header/landing-header.component';
import { LandingHeroComponent } from '../../components/landing-hero/landing-hero.component';
import { LogbookComponent } from '../../components/logbook/logbook.component';
import { PanelTourComponent } from '../../components/panel-tour/panel-tour.component';
import { PlacesStripsComponent } from '../../components/places-strips/places-strips.component';
import { PricingComponent } from '../../components/pricing/pricing.component';
import { TRIAL_DAYS } from '../../data/plans';

/**
 * Screen · sitio público de ARGOS (antes del login). Cada sección es un
 * componente; aquí solo se ordenan, con el cierre y el pie. Todo lo que se ve
 * del producto es real: pantallas de la app y del panel, y piezas del panel.
 * `/#demo` abre directamente el formulario de demo.
 */
@Component({
  selector: 'app-landing-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    FlagComponent,
    LogoComponent,
    PhotoComponent,
    DrawerComponent,
    LandingHeaderComponent,
    LandingHeroComponent,
    FourHoursComponent,
    PanelTourComponent,
    PlacesStripsComponent,
    PricingComponent,
    BrandPreviewComponent,
    LogbookComponent,
    GrecaComponent,
    FaqComponent,
    DemoRequestComponent,
  ],
  templateUrl: './landing.component.html',
  styles: `
    :host { display: block; background: #fff; }
    main > section { scroll-margin-top: 0; }

    .close { position: relative; display: flex; align-items: center; min-height: clamp(600px, 52vw, 1240px); overflow: hidden; color: #fff; isolation: isolate; }
    .close app-photo { z-index: -2; }
    .close::before { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(95deg, rgb(0 29 35 / 0.78), rgb(0 29 35 / 0.55) 40%, rgb(0 29 35 / 0) 72%); }
    .close .land-h2 { max-width: 9em; font-size: clamp(42px, 5.4vw, 128px); line-height: 1.01; }
    .close .land-text { max-width: 30em; margin: 24px 0 34px; }

    footer { padding-block: clamp(56px, 5vw, 110px) 30px; background: var(--color-primary); font-size: 15px; color: rgb(255 255 255 / 0.84); }
    .cols { display: grid; gap: 44px 40px; }
    .brand p { max-width: 28em; margin-top: 18px; line-height: 1.6; }
    footer h2 { margin-bottom: 14px; font-size: 15px; font-weight: 700; color: #fff; }
    footer li + li { margin-top: 9px; }
    footer a:hover, footer button:hover { color: #fff; text-decoration: underline; text-underline-offset: 4px; }
    .langs { display: flex; flex-wrap: wrap; gap: 10px 22px; margin-top: 26px; }
    .langs li + li { margin: 0; }
    .langs button { display: flex; align-items: center; gap: 10px; font-weight: 700; }
    .langs [aria-current] { color: #fff; text-decoration: underline; text-underline-offset: 5px; text-decoration-thickness: 2px; }
    .credits ul { font-size: 13px; line-height: 1.5; }
    .last { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; margin-top: clamp(44px, 4vw, 80px); padding-top: 24px; border-top: 1px solid rgb(255 255 255 / 0.2); font-size: 14px; }
    .made { display: flex; align-items: center; gap: 9px; }
    @media (min-width: 640px) { .cols { grid-template-columns: 1fr 1fr; } }
    @media (min-width: 1100px) { .cols { grid-template-columns: 1.7fr 0.8fr 0.8fr 1.5fr; } }
  `,
})
export class LandingComponent {
  protected readonly tr = tr;
  protected readonly session = inject(SessionStore);
  protected readonly language = inject(LanguageService);
  protected readonly lang = LANG;
  protected readonly languages = LANGS;
  protected readonly demoOpen = signal(false);
  protected readonly trialDays = TRIAL_DAYS;
  protected readonly photos = PHOTOS;
  protected readonly credits = PHOTO_CREDITS;
  protected readonly year = new Date().getFullYear();
  protected readonly links = [
    { id: 'operacion', label: tr('Operación') },
    { id: 'panel', label: tr('Panel web') },
    { id: 'precios', label: tr('Precios') },
    { id: 'empresas', label: tr('Multiempresa') },
    { id: 'seguridad', label: tr('Seguridad') },
    { id: 'nombre', label: tr('Por qué ARGOS') },
  ];

  constructor() {
    inject(ActivatedRoute)
      .fragment.pipe(takeUntilDestroyed())
      .subscribe((f) => {
        if (f === 'demo') this.demoOpen.set(true);
      });
  }
}
