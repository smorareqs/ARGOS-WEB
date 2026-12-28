import { Target } from '@screenplay';
import { Button, Field, Heading } from '@support';

export const EmailField = Field('Correo electrónico');
export const PasswordField = Field('Contraseña');
export const SignInButton = Button('Iniciar sesión');
export const TenantChooser = Heading('Elige una empresa');

// Recuperar la contraseña.
export const ForgotPasswordLink = Button('¿Olvidaste tu contraseña?');
export const SendLinkButton = Button('Enviar enlace');
export const NewPasswordField = Field('Contraseña nueva');
export const RepeatPasswordField = Field('Repite la contraseña');
export const SavePasswordButton = Button('Guardar contraseña');

// Invitación.
export const InviteeName = Field('Tu nombre completo');
export const CreatePasswordField = Field('Crea una contraseña');
export const YourPasswordField = Field('Tu contraseña');
export const AcceptButton = Button('Aceptar y entrar');

// Barra superior.
export const UserMenu = Button('Menú de usuario');
export const CompanySwitcher = Button('Cambiar de empresa');

// Perfil.
export const FullName = Field('Nombre completo');
export const Phone = Field('Teléfono');
export const SaveChanges = Button('Guardar cambios');
export const CurrentPassword = Field('Contraseña actual');
export const ProfileNewPassword = Field('Contraseña nueva');
export const ProfileRepeatPassword = Field('Repite la contraseña nueva');
export const ChangePasswordButton = Button('Cambiar contraseña');
export const ActivateButton = Button('Activar');
export const VerifyButton = Button('Verificar y entrar');
export const DeactivateButton = Button('Desactivar');

/** La clave que se muestra en grupos de 4 para quien no puede escanear el QR. */
export const TotpSecret = Target.the('clave de la verificación en dos pasos').by((s) =>
  s.getByRole('button').filter({ hasText: /^\s*[A-Z2-7]{4}( [A-Z2-7]{1,4}){3,}\s*$/ }),
);

export const TotpQr = Target.the('código QR de la verificación en dos pasos').by((s) =>
  s.getByRole('img', { name: 'Código QR para tu app de autenticación', exact: true }),
);

export const CodeDigit = (n: number) =>
  Target.the(`casilla ${n} del código`).by((s) => s.getByRole('textbox', { name: `Dígito ${n}`, exact: true }));

/** Un dispositivo de la lista de sesiones abiertas. */
export const Session = (text: string | RegExp) =>
  Target.the('sesión').by((s) => s.getByRole('listitem')).withText(text);

export const Sessions = Target.the('sesiones abiertas').by((s) =>
  s.getByRole('listitem').filter({ hasText: /activa ahora|hace \d+|ayer/ }),
);

export const PageTitle = (name: string | RegExp) =>
  Target.the(`título de la página «${name}»`).by((s) =>
    s.getByRole('heading', { level: 1, name, exact: typeof name === 'string' }),
  );

// Crear cuenta.
export const SignUpButton = Button('Crear cuenta');
export const CompanyName = Field('Nombre de tu empresa');
export const WorkEmail = Field('Correo de trabajo');

/** Opción del selector de idioma del sitio y del acceso. */
export const LanguageChoice = (label: string) =>
  Target.the(`idioma «${label}»`).by((s) => s.getByRole('menuitemradio', { name: label, exact: true }));
