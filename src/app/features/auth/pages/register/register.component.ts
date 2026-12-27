import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthApi } from '../../../../core/auth/auth-api.service';
import { TokenStorage } from '../../../../core/auth/token-storage';
import { toApiError } from '../../../../core/http/api-error';
import { ToastService } from '../../../../core/services/toast.service';
import { SessionStore } from '../../../../core/store/session.store';
import { ButtonComponent } from '../../../../shared/atoms/button/button.component';
import { IconComponent } from '../../../../shared/atoms/icon/icon.component';
import { InputComponent } from '../../../../shared/atoms/input/input.component';
import { FormFieldComponent } from '../../../../shared/molecules/form-field/form-field.component';
import { OtpInputComponent } from '../../../../shared/molecules/otp-input/otp-input.component';
import { AuthShellComponent } from '../../components/auth-shell/auth-shell.component';
import { PasswordMeterComponent } from '../../components/password-meter/password-meter.component';
import { passwordError } from '../../utils/password';
import { tr } from '../../../../core/i18n/i18n';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Segundos entre un código y el siguiente. */
const RESEND_AFTER = 30;
const TRIAL_DAYS = 15;
const PLANS: Readonly<Record<string, string>> = {
  inicio: tr('Inicio##plan'),
  operacion: tr('Operación##plan'),
  completo: tr('Completo##plan'),
};

/**
 * Screen · crear cuenta (`/registro`, con `?plan=` desde los precios). Dos
 * pasos: los datos y el código que llega al correo. Con el código correcto la
 * API crea la empresa con sus días de prueba y la persona entra directo.
 */
@Component({
  selector: 'app-register-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AuthShellComponent, RouterLink, ButtonComponent, IconComponent, InputComponent, FormFieldComponent, OtpInputComponent, PasswordMeterComponent,
  ],
  template: `
    <app-auth-shell>
      @if (!signupId()) {
        <form novalidate class="reveal" (submit)="start($event)">
          <h1 class="font-display text-[32px] font-semibold leading-tight tracking-display text-primary">{{ tr('Crea tu cuenta') }}</h1>
          <p class="mb-7 mt-2 text-[14px] leading-relaxed text-text-body">
            {{ tr('{0} días de prueba con el plan {1}. Sin tarjeta.', trialDays, planName()) }}
            <a routerLink="/" fragment="precios" class="whitespace-nowrap font-bold text-primary underline decoration-border-field underline-offset-4 hover:decoration-primary">{{ tr('Ver planes') }}</a>
          </p>

          <app-form-field [label]="tr('Tu nombre completo')" for="reg-name" [error]="msg('full_name')" class="mb-4">
            <app-input icon="badge" inputId="reg-name" autocomplete="name" [invalid]="!!msg('full_name')" [(value)]="fullName" />
          </app-form-field>
          <app-form-field [label]="tr('Nombre de tu empresa')" for="reg-company" [error]="msg('company')" class="mb-4">
            <app-input icon="building" inputId="reg-company" autocomplete="organization" [invalid]="!!msg('company')" [(value)]="company" />
          </app-form-field>
          <app-form-field [label]="tr('Correo de trabajo')" for="reg-email" [error]="msg('email')" class="mb-4">
            <app-input type="email" icon="mail" inputId="reg-email" autocomplete="email" [invalid]="!!msg('email')" [(value)]="email" />
          </app-form-field>
          <app-form-field [label]="tr('Crea una contraseña')" for="reg-password" [error]="msg('password')" class="mb-2">
            <app-input type="password" icon="lock" inputId="reg-password" autocomplete="new-password" [placeholder]="tr('Al menos 8 caracteres')" [invalid]="!!msg('password')" [(value)]="password" />
          </app-form-field>
          <app-password-meter [value]="password()" class="mb-6" />

          @if (error(); as err) {
            <p class="reveal-soft mb-4 flex items-start gap-2 rounded-sm bg-danger-soft px-3.5 py-2.5 text-[12.5px] text-danger" role="alert">
              <app-icon name="alert" [size]="16" class="mt-px" /> {{ err }}
            </p>
          }
          <app-button variant="primary" size="lg" type="submit" [full]="true" [loading]="busy()">
            <span>{{ tr('Crear cuenta') }}</span>
            @if (!busy()) {
              <app-icon name="arrow-right" [size]="18" />
            }
          </app-button>
        </form>
      } @else {
        <form novalidate class="reveal" (submit)="verify($event)">
          <button type="button" class="mb-6 flex items-center gap-1.5 rounded-xs text-[12.5px] font-bold text-text-secondary hover:text-primary" (click)="back()">
            <app-icon name="arrow-left" [size]="15" /> {{ tr('Cambiar mis datos') }}
          </button>
          <h1 class="font-display text-[32px] font-semibold leading-tight tracking-display text-primary">{{ tr('Revisa tu correo') }}</h1>
          <p class="mb-7 mt-2 text-[14px] leading-relaxed text-text-body">
            {{ tr('Te enviamos un código de 6 dígitos a') }} <b class="break-all text-primary">{{ email().trim() }}</b>. {{ tr('Vence en 15 minutos.') }}
          </p>
          <app-otp-input [(value)]="code" [invalid]="!!error()" (completed)="verify()" />
          @if (error(); as err) {
            <p class="reveal-soft mt-3 text-[12.5px] text-danger" role="alert">{{ err }}</p>
          }
          <div class="mt-7">
            <app-button variant="primary" size="lg" type="submit" [full]="true" [loading]="busy()">{{ busy() ? tr('Preparando tu empresa…') : tr('Confirmar y entrar') }}</app-button>
          </div>
          <p class="mt-5 text-[13px] leading-relaxed text-text-body">
            {{ tr('¿No llegó? Mira en correo no deseado.') }}
            <button type="button" class="font-bold text-primary underline decoration-border-field underline-offset-4 enabled:hover:decoration-primary disabled:text-text-secondary disabled:no-underline" [disabled]="wait() > 0 || busy()" (click)="resend()">
              {{ wait() > 0 ? tr('Enviar otro en {0} s', wait()) : tr('Enviar otro código') }}
            </button>
          </p>
        </form>
      }
    </app-auth-shell>
  `,
})
export class RegisterComponent {
  protected readonly tr = tr;
  private readonly api = inject(AuthApi);
  private readonly session = inject(SessionStore);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  /** `?plan=` de la tarjeta de precios (withComponentInputBinding). */
  readonly plan = input<string | undefined>();

  protected readonly trialDays = TRIAL_DAYS;
  private readonly planKey = computed(() => (this.plan() && PLANS[this.plan()!] ? this.plan()! : 'operacion'));
  protected readonly planName = computed(() => PLANS[this.planKey()]);

  protected readonly fullName = signal('');
  protected readonly company = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly code = signal('');
  protected readonly signupId = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly wait = signal(0);
  private readonly sent = signal(false);
  private readonly serverErrors = signal<Record<string, string>>({});
  private timer?: ReturnType<typeof setInterval>;

  /** Lo que falta en cada campo; se muestra desde el primer intento. */
  private readonly missing = computed<Record<string, string | null>>(() => ({
    full_name: this.fullName().trim().length < 2 ? tr('Escribe tu nombre.') : null,
    company: this.company().trim().length < 2 ? tr('Escribe el nombre de tu empresa.') : null,
    email: EMAIL.test(this.email().trim()) ? null : tr('Escribe un correo válido, por ejemplo ana@tuempresa.com.'),
    password: passwordError(this.password()),
  }));

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  protected msg(field: string): string | null {
    return (this.sent() ? this.missing()[field] : null) ?? this.serverErrors()[field] ?? null;
  }

  protected async start(e: Event): Promise<void> {
    e.preventDefault();
    this.sent.set(true);
    if (this.busy() || Object.values(this.missing()).some(Boolean)) return;
    await this.send();
  }

  protected async resend(): Promise<void> {
    if (await this.send()) this.toast.success(tr('Te enviamos otro código.'));
  }

  /** Pide el código. Cada envío trae un registro nuevo: el anterior ya no se usa. */
  private async send(): Promise<boolean> {
    this.busy.set(true);
    this.error.set(null);
    this.serverErrors.set({});
    try {
      const res = await this.api.startSignup({
        full_name: this.fullName().trim(),
        company: this.company().trim(),
        email: this.email().trim(),
        password: this.password(),
        plan_key: this.planKey(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      this.code.set('');
      this.signupId.set(res.id);
      this.countDown();
      return true;
    } catch (err) {
      const api = toApiError(err);
      const fields: Record<string, string> = {};
      for (const f of ['full_name', 'company', 'email', 'password']) {
        const text = api.field(f);
        if (text) fields[f] = text;
      }
      this.serverErrors.set(fields);
      if (!Object.keys(fields).length) this.error.set(api.detail);
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  protected async verify(e?: Event): Promise<void> {
    e?.preventDefault();
    const id = this.signupId();
    if (!id || this.busy()) return;
    if (this.code().length !== 6) {
      this.error.set(tr('El código tiene 6 dígitos.'));
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      const res = await this.api.verifySignup(id, { code: this.code(), device: TokenStorage.device() });
      if (res.status !== 'authenticated') return;
      await this.session.establish(res, true);
      this.toast.success(tr('Te damos la bienvenida a {0}.', this.company().trim()));
      await this.router.navigateByUrl('/inicio');
    } catch (err) {
      this.code.set('');
      this.error.set(toApiError(err).detail);
    } finally {
      this.busy.set(false);
    }
  }

  protected back(): void {
    this.signupId.set(null);
    this.error.set(null);
  }

  private countDown(): void {
    clearInterval(this.timer);
    this.wait.set(RESEND_AFTER);
    this.timer = setInterval(() => {
      this.wait.update((s) => s - 1);
      if (this.wait() <= 0) clearInterval(this.timer);
    }, 1000);
  }
}
