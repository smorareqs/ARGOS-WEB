# Sistema de diseño de ARGOS web: ficha rápida

Fuente de verdad: `src/app/shared/tokens/argos-tokens.css` (tokens) y `docs/DISENO.md`
(decisiones). Si algo de aquí contradice el código, manda el código: actualiza esta ficha.

## Tokens

**Color** (Tailwind los expone como `bg-primary`, `text-text-body`, etc.):

| Token | Valor | Uso |
| --- | --- | --- |
| `--color-primary` | `#003841` | Teal profundo: títulos, texto fuerte, panel de navegación |
| `--color-primary-deep` | `#002a31` | Fondos de ilustración, bloque teal |
| `--color-secondary` | `#c5873c` | Dorado: acento de marca (indicador del menú, etiquetas, gráficos), foco (anillo 2 px). No para texto de acción: 3.0:1 sobre blanco |
| `--color-action` / `--color-on-action` | `#b5582a` / `#fff` | Terracota: botón principal y enlaces de acción (4.8:1). Un solo color sólido por pantalla (propuesta del 2026-11-22, por confirmar) |
| `--color-teal-muted` / `-washed` | `#3a6168` / `#e6eeec` | Rellenos secundarios, fondos suaves |
| `--color-success/warning/danger` (+ `-soft`) | `#5a8a6b` / `#9a6722` / `#892f26` | Estados |
| `--color-background` | `#f4f1ea` | Fondo del panel |
| `--color-surface` / `-soft` | `#fff` / `#fbfaf6` | Tarjetas |
| `--color-text-body/secondary/muted` | `#5a5a52` / `#7d7d72` / `#9a9a90` | Texto |
| `--color-border-field/card`, `--color-divider` | `#e2ded3` / `#ede9de` / `#f0ece2` | Bordes |

**Radios:** `--radius-xs` 4 · `-sm` 6 · `-field` 8 (botones, campos) · `-tile` 10 · `-card` 12 ·
`-hero` 14 (fotos) · `-sheet` 16 · `-pill` (solo chips y avatares).

**Sombras:** `--shadow-e1` (tarjetas en reposo), `-e2` (hover), `-e3` (tarjetas flotantes sobre
fotos), `--shadow-edge` (brillo interno en superficies oscuras).

**Tipografía:** `font-display` + `tracking-display` para títulos (Plus Jakarta 600, tracking
-0.024 em; la landing lo cierra a -0.036 em). Texto en `font-sans` (Plus Jakarta 400/500/700).
`tabular` para cifras. El wordmark del logo siempre en EB Garamond 600.

**Movimiento:** `--dur-fast/base/slow` (150/250/400 ms), `--ease-enter/exit/standard`,
resortes `--spring-standard` (440 ms), `--spring-snappy` (245), `--spring-bounce` (360, 6 %
rebote), `--spring-gentle` (590); cada uno con su `-dur`. Listas: `.reveal` + `--i` (30 ms por
elemento, máx. 8). Siempre `@media (prefers-reduced-motion: reduce)`.

**Marca por empresa** (2026-12-22): `BrandService` (`core/brand`) pone en `<html>` los cuatro colores
de la empresa y `data-brand`; el bloque `:root[data-brand]` de los tokens deriva los demás. Para que una
pantalla la respete:

* Nada de teal o dorado escritos a mano. Usa los tokens y, con transparencia,
  `rgb(var(--primary-rgb) / 0.08)` o `rgb(var(--secondary-rgb) / 0.2)`.
* Un estado nunca usa `--color-action` ni `--color-secondary`: usa `success`, `warning`, `danger` o
  `--color-attention` (atrasos y contadores por atender). Con otra marca, el botón puede ser azul.
* La columna de hoy en tableros usa `--today-tint`.
* Los textos no nombran colores ("va en dorado"): di "va resaltado".
* Landing, acceso y plataforma no llevan marca de empresa.
* Para mostrar una marca en un pedazo de página sin tocar el resto, usa la clase `.brand-scope` con los cuatro
  colores en `style` (lo hace `app-brand-preview` en la landing).

## Componentes compartidos (`src/app/shared`)

**Átomos**

| Selector | Entradas clave | Cuándo |
| --- | --- | --- |
| `app-button` | `variant` (primary = terracota, secondary = teal lavado, tertiary, ghost, danger, pill, link, icon), `size`, `loading`, `full` | Toda acción; una sola `primary` por vista |
| `app-icon` | `name` (~100 íconos de línea; nuevos en fase 2: pencil, grip, camera, checklist, chevron-up; en fase 3: droplet, wrench, bolt, wind, plug, brush, sofa, file, upload; en fase 4: arrow-down, arrow-up, wallet), `size` | Controles, navegación, metadatos |
| `app-spot-icon` | `name`, `size`, `tint` | Ilustración que representa un concepto o tipo de tarea. Hay 21: offline, evidence, companies, alerts, compliance, map, isolated, roles, switch, features, two-step, retention, logbook, sessions, cleaning, maintenance, arrivals, inventory, parking, pool, payroll |
| `app-dim-icon` (incluye objetos de inventario: `linens`, `amenities`, `kitchen`, `key`) | `name`, `size`, `animate` | Ícono con volumen (ref. Airbnb 2025) cuando un ícono representa algo: indicadores (`app-stat-tile` lo usa solo vía `DIM_FROM_LINE`), tipos de propiedad, alertas, estados vacíos, pines. Hay 19: house, apartment, room, building, other, cleaning, clock, incident, arrivals, warning, balance, box, team, chart, calendar, done, lock, blocked, search. `animate=false` en listas largas y pines |
| `app-ink-icon` | `name`, `size` (32) | Dibujo a tinta con mancha de color corrida y gesto al pasar el cursor (con `.group`). Se usa en el menú y en Inicio (cifras del día, filas de Pendiente, vacíos) y en Configuración. Hay 27: sun, house, clipboard, box, wrench, suitcase, umbrella, car, chat, people, badge, chart, bell, notebook, gear, building, clock, broom, ticket, card, key, globe, shield, receipt, bucket, palette, plug; el color de cada uno está en `INK_COLORS`. Se genera, no se edita (ver abajo) |
| `app-ink-tool` | `name`, `size` (32) | Los mismos dibujos más 12 de acciones concretas (lápiz, sello, puerta, cono, billetes…). Va aparte para no pesar en el arranque: solo en pantallas perezosas. |
| `app-avatar` | `initials`, `name`, `size`, `photo`, `ring` | Personas (foto o Notionists; iniciales solo si falla) |
| `app-tenant-mark` | `name`, `logo`, `size` | Empresas (logo o marca generada) |
| `app-photo` | `photo` (de `PHOTOS`), `sizes`, `eager` | Fotos con srcset y fundido |
| `app-logo` | `size`, `tone`, `wordmark`, `intro` | Logo (trazo animado con `intro`) |
| `app-flag` | `code` (gt, us, ca), `width` | Bandera de un idioma (`LANGS[].flag`) o de un lugar. Es decorativa: el nombre siempre va al lado |
| `app-badge`, `app-checkbox`, `app-input`, `app-select`, `app-spinner`, `app-count-up` | — | Formularios y estados |

**Moléculas:** `app-company-lockup` (logo de la empresa y "Con tecnología de ARGOS"; `name`, `wordmark`,
`mark`; la firma se oculta bajo `lg` salvo con `always`), `app-page-header` (banda blanca a todo el ancho desde 2026-12-07: `title`, `facts`
o `subtitle` con " · " que se parte en cifras, acciones como contenido, y las ranuras
`[headerTabs]` para las pestañas, `[headerCrumbs]` para la ruta de una ficha, `[headerLead]` para
miniatura o avatar y `[headerMeta]` para insignias; `eyebrow` ya no se muestra; un `HeaderFact`
con `sample: true` lo quitan las capturas de producto), `app-stat-tile` (label, value,
total, icon, tone, note), `app-card`, `app-empty-state`, `app-filter-chips`, `app-segmented`,
`app-tabs` (subpantallas con subrayado y contador; `ink` pone un dibujo delante, en todas o en ninguna; `attention` lo pinta con `--color-attention`; flechas,
Inicio y Fin para moverse; dentro de la cabecera con `headerTabs`),
`app-unit-tile` (ficha de unidad: `label` corto con `unitLabel(nombre, edificio)`, `code`, `meta`,
`state` con punto y texto, `people`, `incidents`),
`app-form-sheet` (formulario en drawer: cabecera con ilustración, campos y pie fijo),
`app-bar-chart` (una serie, vertical u horizontal, `highlight` en el color de acento) y
`app-line-chart` (una serie en el tiempo, guía y tooltip),
`app-menu`, `app-form-field`, `app-search-bar`, `app-avatar-stack`, `app-live-pill`,
`app-otp-input`, `app-arch-cover` (portada SVG generada de una propiedad), `app-user-picker`
(buscar y elegir personas con avatar, o cosas con etiqueta corta como el código de una propiedad),
`app-demo-data-note` (aviso "Simulado"), `app-photo-picker` (`[(files)]`, `label`, `max`: elegir fotos
con miniaturas y quitar; reporte y solución de incidencias).

**Elegir opciones** (Roles, 2026-12-27): `app-pick-tile` (`label`, `ink`, `hint`, `checked`, `disabled`, `(picked)`; `radio`
con `group` si es una sola, `row` para acostarla). Es una casilla (con forma de interruptor) o un radio de verdad con su dibujo; úsala en vez de una
lista de casillas o un desplegable cuando cada opción representa algo.

**Bloque que manda, con foto** (Configuración, 2026-12-27): `app-lead-panel` (`title`, `hint`, `photo` de `PHOTOS`,
`nested` si va dentro de una sección con el mismo nombre; ranuras `[leadIntro]` y `[leadAction]`). Lleva la foto bajo un velo del
color principal; sin `photo`, solo el color. Uno por pantalla y con fotos de Unsplash (las de Commons exigen crédito).
Utilidades de `styles.css` que lo acompañan: `.lead-action` (botón blanco sobre color; `.is-ghost` para el
secundario), `.on-dark` y `.on-light` (trazo de los dibujos a tinta sobre color o sobre blanco), `.section-title` (título
suelto sobre el fondo), `.link-action` (acción de fila, "Editar"; con `.is-quiet` para quitar o revocar) y `.surface-lead`
(tarjeta blanca). Los datos se leen como texto, con filetes, y se editan por fila. `app-setting-section` existe
pero ya no se usa.

**Organismos:** `app-sidebar` (la única navegación desde 2026-12-06; ya no hay barra de secciones
arriba): panel flotante que sale del botón de menú de la topbar, con una fila por sección y su
`app-ink-icon` (campo `ink` de `navigation.ts`); la activa lleva un trazo de marcador de su color.
Lo abre y cierra `main-layout`: vistazo al pasar el cursor, fijo con clic, `app-topbar` (a todo el
ancho, con botón de menú y logo), `app-data-table` (+ `ng-template[appCell]`),
`app-drawer`, `app-board` (columnas por estado con `ng-template[appBoardCard]` y arrastre
opcional entre columnas), `app-notification-tray` (bandeja de la campana: `[(open)]`, lee
`NotificationsStore`, sin leer y antes, navega a `data.route`).

**Piezas de módulo que se pueden reusar** (fase 7, viven en su feature):

* `itinerary/components/queue-board`: cola del día en carriles con orden de llegada. Es el
  patrón para cualquier trabajo que se hace "en el orden en que se libera".
* `maintenance/components/schedule-panel`: semana corrida o mes, con una bandeja "Sin programar"
  al lado. Se arrastra con HTML5 (`text/argos-ticket`), y los días pasados no aceptan nada.
* `chat/components/chat-media` (`app-chat-media` y `app-media-viewer`): cuadrícula de fotos y
  videos con "+N", y visor a pantalla completa con flechas y Esc.
* `hr/components/rotation-editor` y `shift-form`: formularios en drawer, con vista previa de 14
  días y muestras de color tipo radio.

**Servicios y utilidades:** `ConfirmService.ask` y `askReason` (pide motivo con chips; úsalo
al mover, corregir, ajustar o rechazar), `ApiClient` (`core/http/http-api.ts`, base de los
`Http*Api`), `shared/utils/time.ts` (días locales `AAAA-MM-DD`, `mondayOf`, `gtq`),
`plural.ts` y `csv.ts` (`downloadCsv`). `NotificationsStore` (`core/store`, raíz: sondea cada 60 s,
`hasUnread` enciende el punto de la campana). Campos nativos de fecha, hora y número: clase
`field-native`. Barra de filtros fija: `toolbar-glass`.

**Directivas:** `appTilt` (inclinación 3D que sigue al cursor; lo que lleve `.pop` dentro se adelanta), `appInView` (clase `.is-in` al entrar en pantalla; evento `entered`),
`appScrollProgress` (`--p` de 0 a 1 según el scroll).

**Mapa del Inicio** (`features/dashboard/components/properties-map`): `region-geo.ts`
(geografía real y `project(lat, lng)` al lienzo 600×340), `region-map` (base cartográfica que
mantiene textos y trazos a tamaño fijo según `unit`), `properties-map` (cámara, grupos, gestos) y
`map-card`. Para sumar un lugar, un volcán o una carretera, agrégalo en coordenadas en
`region-geo.ts`.

**Enlaces que son botón principal:** `.cta` (y `.cta-sm`, `.cta-lg`) en `styles.css`, igual a `app-button` primary.

**Solo en la landing** (`features/landing`). La retícula y la escala de texto están en `landing.css`: `.land-wrap`
(crece hasta 1760 px), `.land-h2`, `.land-h3`, `.land-text` y `.land-pad`. Componentes, en el orden de la página:
`app-landing-hero`, `app-four-hours` (la historia; `key-line.ts` traza la greca), `app-panel-tour`,
`app-places-strips`, `app-pricing`, `app-brand-preview`, `app-logbook`, `app-greca` y `app-faq`. `app-phone`
(`clock`, `light`) es el teléfono: pone el marco y la barra de estado sobre lo que lleve dentro. `rotation()`
(`data/rotation.ts`) pasa fotos y se puede pausar. Las clases propias no se pueden llamar como una utilidad de
Tailwind (`.inline`, `.grid`, `.ring`): heredan sus estilos. Si el panel necesita una pieza, se mueve a `shared`.

**Medios:** `shared/media/photos.ts` (`PHOTOS`: antiguaArch, antiguaStreet, antiguaView, atitlan, miamiBeach,
laJolla, tremblant, banff, quebec, lakeRoom, beachPool, brightRoom, cleaning, maintenance; créditos en `PHOTO_CREDITS`),
`demo-brands.ts` (logos de las empresas de demo), `generated-art.ts` (DiceBear).

## Cómo dibujar un ícono con volumen (`app-dim-icon`)

No se edita el componente a mano: se agrega el objeto en
`scripts/dim-icons/dim-icons.mjs` y se corre `node scripts/dim-icons/emit.mjs` (genera el
componente, su CSS y los degradados `#dg-*` de index.html). Lienzo 48×48:

* Sombra de contacto con `shadow(rx)`, caras con los degradados (`f('sand')`, `f('teal-dk')`…; el
  oscuro es la cara en sombra), `prism()` para cajas y barras isométricas y `shine()` para el
  brillo del borde iluminado.
* Un detalle dorado en `.di-accent`; las piezas que se mueven llevan su clase (`di-win`,
  `di-hop`, `di-swing` con su `transform-origin`, etc., ver `css.mjs`).
* Revísalo con `node scripts/dim-icons/board.mjs <html>` y `shot.mjs` a 96, 56, 40 y 24 px:
  debe leerse a 24.

## Cómo dibujar un ícono a tinta (`app-ink-icon`)

Los del menú van en `ICONS` y los de una acción, que salen en `app-ink-tool`, en `TOOLS`.
Tampoco se edita el componente. Se dibuja en `scripts/ink-icons/`:

1. Agrega la forma en `shapes.mjs`, en el lienzo 40×40, con líneas, polígonos, elipses y curvas
   simples. Lleva pocos detalles y una o dos zonas de color.
2. Si lo necesitas, ajusta `ink.mjs`. Ahí está el trazo de pincel, con grosor variable y más fino
   en las puntas, y la mancha de color, desplazada y de borde irregular. Todo sale de una semilla
   fija, así el dibujo no cambia entre corridas.
3. Revísalo con `board.mjs` y `shot.mjs` a 24, 32, 48 y 72 px. Tiene que leerse a 24.
4. Corre `node emit.mjs`, que escribe el componente y `ink-icon.css`, global e importado desde
   `styles.css`.

El color va en `INK_COLORS`. Se usa en la navegación, en Inicio y en Configuración. En el resto de pantallas
siguen `app-dim-icon` y `app-spot-icon`, aunque el usuario llamó "AI slop" a los dim-icons de
Inicio (ronda 9). Antes de ponerlos en una pantalla nueva, prefiere la tinta.

Las elipses con `close: true` empiezan en un ángulo al azar. Para cúpulas u orejas parciales,
usa `curve`.

## Cómo dibujar una ilustración nueva (`app-spot-icon`)

Lienzo 64×64 con placa redondeada (rx 16). Dentro de `<g class="ink">` (trazo teal `#003841`
de 2 px, extremos redondeados) y con el filtro de sombra desplazada que ya tiene el componente:

* Objetos reconocibles de la operación (no metáforas abstractas), con rellenos de la paleta:
  blanco, `#E3EEEA` (menta), `#F3E3CC` (arena), `#3A6168` (teal medio).
* Un solo detalle de acento dorado `#C5873C` dentro de `<g class="accent">`: es lo que se mueve
  al pasar el cursor.
* Pruébala antes en un tablero HTML a 40, 56 y 96 px y sobre placa arena y menta (ver
  "Tableros de comparación" en SKILL.md). Debe leerse a 40 px.

## Gráficos

Antes de dibujar uno, carga el skill `dataviz`. Una serie por gráfico en teal, el dato a
destacar en dorado, sin ejes dobles. Si necesitas colores categóricos (como los canales de
Reservas), valídalos con su `validate_palette.js` y fija el orden.

## Reglas de arquitectura que afectan al diseño

* Componentes standalone, `ChangeDetectionStrategy.OnPush`, signals, sin zone.js.
* Presupuesto de estilos por componente: aviso a 4 kB, error a 8 kB. Lo compartido va en
  `styles.css` o en tokens.
* Las features **nunca** importan `environment`: usan tokens de inyección (`API_BASE_URL`,
  `MOCK_MODULES`, `DEMO_TENANT_LOGOS`).
* Módulos sin endpoint real usan su mock (`MOCK_MODULES`) y muestran `app-demo-data-note`. El
  rediseño no cambia contratos de la API (`docs/plans/fase0X.md` en APP). Los mocks de
  operación se derivan de `core/mocks/demo-ops.ts` (mismas propiedades y personas).
* Un módulo puede mezclar API real y mock por servicio: RRHH usa `hr` para nómina y disciplina y
  `attendance` para asistencia (ver `features/hr/hr.providers.ts`).
* `app-score-track` (`features/hr/components`): barra de puntaje con el color del nivel y un corte donde
  empieza cada uno. Úsala para cualquier resultado sobre un máximo.
* `app-billing-banner` (molécula, en main-layout): aviso de pago vencido o solo lectura según
  `tenant.billing_status` de `/auth/me`. No lo repitas en las pantallas.
* Descargas autenticadas (Excel, PDF): `ApiClient.blob(path, nombreDeRespaldo)` toma el nombre de
  `Content-Disposition` y `downloadBlob(nombre, blob)` (`shared/utils/csv.ts`) lo guarda.
* Mobile-first: todo funciona a 390 px, sin scroll horizontal.
* Textos de interfaz en español, tuteo, frases cortas (ver `APP/docs/plans/ux-ui.md`). Siempre dentro de
  `tr('…')`, con su traducción en `core/i18n/en.ts` y `fr.ts`; `npm run i18n` dice qué falta. Revisa la pantalla
  en los tres idiomas (`app-lang-switch` los cambia); el francés es el más largo. Reglas en `docs/ARCHITECTURE.md`, "Idiomas".
