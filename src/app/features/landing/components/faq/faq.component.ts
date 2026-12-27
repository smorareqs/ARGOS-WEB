import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { TRIAL_DAYS } from '../../data/plans';
import { tr } from '../../../../core/i18n/i18n';

/** Preguntas antes de crear la cuenta. Solo lo que ya es cierto en el producto. */
@Component({
  selector: 'app-faq',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="land-wrap">
      <h2 class="land-h2">{{ tr('Antes de empezar') }}</h2>
      <div>
        @for (q of questions; track q.ask) {
          <details name="faq" [open]="$first">
            <summary class="land-h3">{{ q.ask }}<app-icon name="plus" [size]="24" /></summary>
            <p class="land-text">{{ q.answer }}</p>
          </details>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .land-wrap { display: grid; gap: 34px; }
    details { border-top: 1px solid rgb(0 56 65 / 0.18); }
    details:last-child { border-bottom: 1px solid rgb(0 56 65 / 0.18); }
    summary { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: clamp(20px, 1.7vw, 34px) 4px; cursor: pointer; list-style: none; }
    summary::-webkit-details-marker { display: none; }
    summary app-icon { flex: none; color: var(--color-action); transition: transform var(--dur-base) var(--ease-standard); }
    [open] summary app-icon { transform: rotate(45deg); }
    details p { max-width: 38em; padding: 0 48px 28px 4px; color: var(--color-text-body); }
    [open] p { animation: open 260ms var(--ease-enter); }
    @keyframes open { from { opacity: 0; transform: translateY(-8px); } }
    @media (min-width: 1024px) { .land-wrap { grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.3fr); gap: 60px; } }
  `,
})
export class FaqComponent {
  protected readonly tr = tr;
  protected readonly questions = [
    { ask: tr('¿Necesito una tarjeta para probar?'), answer: tr('No. Creas tu cuenta, confirmas tu correo y tienes {0} días con todo lo del plan que elijas.', TRIAL_DAYS) },
    { ask: tr('¿Se conecta con Airbnb y Booking?'), answer: tr('Sí, por iCal: las reservas de esos sitios aparecen solas en tu calendario. ARGOS no publica anuncios ni cambia tus precios allá.') },
    { ask: tr('¿Mi equipo necesita una computadora?'), answer: tr('No. Quien limpia o repara trabaja desde la app en su teléfono. El panel web es para quien coordina.') },
    { ask: tr('¿Qué pasa si en la casa no hay señal?'), answer: tr('La app sigue: guarda la lista, las fotos y la hora, y las envía cuando vuelve la conexión. El panel web sí necesita internet.') },
    { ask: tr('¿En qué idiomas está?'), answer: tr('El panel está en español, inglés y francés, y cada persona elige el suyo. La app del equipo está en español.') },
    { ask: tr('¿Puedo llevar varias empresas?'), answer: tr('Sí. Entras a todas con la misma cuenta y cada una tiene sus propiedades, su equipo, sus colores y su plan.') },
  ];
}
