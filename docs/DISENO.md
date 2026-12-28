# ARGOS web · Notas de diseño

Antes de diseñar se revisaron sitios reales, de dos grupos: marcas de referencia (Apple,
Airbnb, Samsung) y plataformas del mismo rubro (Breezeway, Hostaway, Guesty). Se capturaron
sus páginas completas y se anotó qué tienen en común. La identidad de ARGOS (teal y dorado,
neutros arena y el logotipo) no cambia; lo que se adoptó son sus reglas, entre ellas una sola
sans para toda la web.

## Qué tienen en común las referencias

| Regla | Dónde se ve en ellas | Cómo se aplica en ARGOS |
| --- | --- | --- |
| Fotografía real, no ilustraciones | Airbnb (anfitriones en su casa), Guesty (interiores, personas con el teléfono), Breezeway (personal de limpieza) | Propiedades reales, Antigua y Atitlán, y personas limpiando, reparando y recibiendo huéspedes |
| El producto real, a la vista | Breezeway y Guesty ponen tarjetas reales de su interfaz sobre las fotos; Apple muestra el producto grande y centrado | Tarjetas reales de ARGOS (tarea validada, checklist, selector de empresas) sobre fotos y una captura real del panel |
| Fondos claros y casi sin decoración | Las seis: blanco o arena, sin degradados con brillo | Blanco y arena alternados; el único fondo oscuro es una foto |
| Botones casi rectos | Hostaway (5 px), Breezeway (12 px) | Botones de 8 px, tarjetas de 12 px y fotos de 14 px |
| Titulares grandes, texto breve, una idea por sección | Apple, Airbnb | Un titular, un párrafo y la prueba visual en cada sección |
| Una sola sans para todo | Apple (SF Pro), Airbnb (Cereal), Samsung (SamsungOne), Guesty (Figtree), Breezeway (Lexend Deca), Hostaway (Montserrat), Linear (Inter); medidas leyendo el estilo computado de cada página | Toda la web usa Plus Jakarta Sans en títulos y texto |
| El fondo nunca es blanco plano | Guesty (crema y bandas de color), Breezeway (gris lavanda y curvas), Apple (bloques gris claro y negro) | Bloques de color a todo el ancho: foto, blanco, teal, el color de la empresa y terracota |

Lo que se evitó por leerse "hecho con IA": degradados oscuros con brillo, vidrio sobre fondos
oscuros, grillas tipo bento, estadísticas inventadas, etiquetas en píldora sobre cada título y
fondos de figuras abstractas.

Primera ronda (HIG de Apple, CSS de Airbnb, One UI de Samsung) y lo que sigue vigente: material
translúcido solo en la capa funcional (cabeceras), resortes como easing `linear()`, elevación
en capas de sombras pequeñas y cabeceras que se condensan al hacer scroll.

## Tipografía

Comparadas con el texto real del hero (`docs/marca/tipografia-propuestas.png`): Plus Jakarta
Sans, Figtree, Manrope e Instrument Sans. Se eligió **Plus Jakarta Sans** (600 en títulos, 400
en texto): geométrica y cálida como Airbnb Cereal y con buenos acentos. Desde el 21-11-2026 es
la tipografía de toda la web (landing, acceso y panel) a través de `--font-display` y
`--font-sans` en `argos-tokens.css`. El tracking de titulares es -0.024 em
(`--display-tracking`) y la landing lo cierra a -0.036 em (-0.04 en la portada) porque sus titulares son más grandes.
EB Garamond queda solo en el wordmark del logo. La app (Flutter) sigue con EB Garamond +
Verdana hasta que Persona B decida alinearla.

## Fondos y formas

* **Color por sección en la landing** (2026-12-26): foto en la portada y el cierre, blanco para leer, teal
  para el panel y el pie, el color de la empresa elegida en multiempresa y terracota en "Por qué ARGOS". Las
  curvas de nivel y el arco ya no se usan. Ver "Landing: las cuatro horas".

## Ilustraciones propias

`shared/atoms/spot-icon`: ilustraciones dibujadas para ARGOS. Se usan en alertas, formularios, vacíos,
las tarjetas de tarea y el panel del acceso: limpieza (atomizador), mantenimiento (caja y llave) y llegadas
(maleta y llave). La landing ya no las usa (2026-12-26): ahí se muestran pantallas y fotos. Placa arena o menta, trazo teal de 2 px, rellenos de la paleta, sombra desplazada que
les da volumen y un detalle de acento en dorado que se mueve al pasar el cursor. Los íconos de
línea (`app-icon`) quedan para controles y navegación.

## Avatares de personas

Sin foto, `app-avatar` muestra un retrato de **DiceBear** (`@dicebear/core`, MIT) en el estilo
**Notionists** (Zoish, CC0, sin atribución obligatoria), el estilo de ilustración de Notion.
Se compararon 12 estilos con los nombres del demo y fue el más sobrio. Ajustes (en
`shared/media/generated-art.ts`):

* Tinta teal de la marca (`#0b3a42`) y fondos menta, arena, gris azulado y crema.
* Cara encuadrada (escala 1.4) para que se lea desde 24 px.
* Sin barba ni gestos: el estilo no sabe nada de la persona y el retrato no intenta adivinarlo
  por el nombre.
* El estilo (~110 kB comprimido) se sirve como JSON estático en `/vendor/dicebear` (angular.json)
  y el motor (~26 kB) es un chunk aparte: no pesa en la carga inicial y se pide una sola vez.
  Mientras carga se ve el color de fondo; si falla, las iniciales.
* Si la persona tiene foto (`photo`), se muestra la foto.

## Logos de empresas

`app-tenant-mark` muestra el logo de la empresa (`logo_url` de la API), como los selectores de
espacio de trabajo de Slack o Linear. Se usa en "Elige una empresa", en el selector de la
barra superior y en la landing.

* **Empresas de demostración:** Garrent, Costa Limpia, Lago Stays y Bugambilia Stays (solo en la landing) tienen
  logos inventados para ARGOS en `public/images/empresas`. Mientras no exista la subida de logos a S3
  (fase01.md §3.8) la API devuelve `logo_url: null`; fuera de producción
  (`demoTenantLogos` en los environments → token `DEMO_TENANT_LOGOS`) la web usa esos
  archivos para las empresas del seed.
* **Sin logo:** una marca abstracta estable generada a partir del nombre (DiceBear · Shapes,
  CC0) con la paleta de ARGOS, nunca una inicial.

## Movimiento

Tokens en `src/app/shared/tokens/argos-tokens.css`. Las curvas de resorte son propias: se
calcularon con un resorte amortiguado (masa 1) y se exportaron como `linear()`.

| Token | Uso | Duración |
| --- | --- | --- |
| `--dur-fast` / `--dur-base` / `--dur-slow` | Estados de botón / aparición / hojas (ux-ui.md §2.4) | 150 / 250 / 400 ms |
| `--spring-standard` | Paneles laterales, indicador del menú, segmentados | 440 ms, sin rebote |
| `--spring-snappy` | Menús desplegables | 245 ms |
| `--spring-bounce` | Toasts, pines del mapa, confirmaciones (6 % de rebote) | 360 ms |
| `--spring-gentle` | Entradas grandes | 590 ms |
| `--ease-enter` / `--ease-exit` | Entradas y salidas (la salida dura ~30 % menos) | — |

Listas: aparición escalonada de 30 ms por elemento, máximo 8 (`.reveal` + `--i`).
"Reducir movimiento" del sistema: todo pasa a fundido de 100 ms y se apagan los bucles.

## Animaciones propias

Cada una cuenta algo del producto; ninguna es decorativa.

* **Ilustraciones.** El detalle de acento de cada ilustración se levanta al pasar el cursor.
* **El trazo del logo.** El símbolo se dibuja en una sola línea al aparecer (cabecera, login y
  "Por qué ARGOS").
* **Checklist que se completa.** En el hero, las casillas se marcan una por una, el contador
  sube de 9 a 12 y la limpieza queda "Validada".
* **El panel se endereza.** La captura del panel entra inclinada y se pone plana mientras se
  hace scroll (`appScrollProgress`, sigue al scroll y se revierte).
* **Cambio de empresa.** El selector de empresas pasa solo de una empresa a otra, como lo hace
  quien trabaja para varias.
* **Antigua a ancho completo.** La foto del Arco de Santa Catalina pasa de tarjeta a ancho
  completo con el scroll.
* **Login.** Las fotos rotan cada 7 s con fundido y un leve acercamiento; las barras inferiores
  marcan el avance y la tarjeta muestra el estado de cada propiedad.
* En el panel siguen el barrido de radar de "Requiere tu atención", el indicador deslizante del
  menú y las ventanas que se encienden en las portadas de propiedades.

## Logotipo

**Concepto.** En la mitología griega, Argos era el guardián al que Hera confiaba lo que más
quería cuidar: lo que quedaba a su cargo nunca quedaba desatendido. El símbolo une las dos
ideas de ARGOS: **una casa (la propiedad) trazada con la greca griega, en una sola línea
continua**. Sube por la pared, cruza el techo, baja y se enrolla hacia dentro como el meandro;
la abertura inferior izquierda es la puerta. Funciona en un solo color y se lee a 16 px.

* Archivos: `public/brand/argos-mark*.svg` (símbolo), `argos-logo*.svg` (horizontal),
  `argos-app-icon.svg` (ícono de app) y `public/favicon.svg` / `favicon.ico`. El trazo está en
  un solo lugar del código: `ARGOS_MARK_PATH` en `shared/atoms/logo`.
* El wordmark va en EB Garamond 600 con tracking 0.18 em. En los SVG es texto: para imprenta
  conviene convertirlo a curvas.
* Se descartaron: la llave con paletón de greca (el anillo con punto parecía un ojo), el
  frontón de templo (se confunde con el ícono de banco) y la alfa con travesaño de greca.
* La app (`packages/design_system/lib/atoms/argos_logo.dart`) sigue con el anillo y punto:
  adoptar el símbolo nuevo es tarea de la app (Persona B), con estos SVG como fuente.

## Fotografía

Catálogo único en `shared/media/photos.ts` y átomo `app-photo` (srcset responsivo, fundido al
cargar, sin saltos de layout).

| Fuente | Fotos | Licencia |
| --- | --- | --- |
| Wikimedia Commons | Arco de Santa Catalina y calle del Arco (Not So Dusty), Antigua desde el Cerro de la Cruz (Simon Burchell), Lago de Atitlán (chensiyuan) | CC BY 2.0 y CC BY-SA 4.0: se acredita en la foto y en el pie |
| Wikimedia Commons | Miami Beach (P. Hughes), La Jolla (Rhododendrites), Mont-Tremblant (Jpatokal), Banff (Adam Bishop), Quebec (Wilfredo Rodríguez) | CC BY 4.0, CC BY-SA 4.0 y CC0 |
| Unsplash | Habitación frente al lago, casa de playa, dormitorio, limpieza, mantenimiento | Licencia Unsplash (uso libre, sin atribución obligatoria) |

* Se sirven desde su origen (no están en el repo). Antes de producción hay que reemplazarlas
  por fotos propias de las propiedades de los clientes, servidas desde nuestro bucket.
* Las fotos de Unsplash no muestran lugares reales de Guatemala: no se rotulan con ubicación.
  Solo las de Commons llevan lugar ("Antigua Guatemala").
* Las pantallas de la landing (`public/images/producto`) son las reales, con un día de ejemplo: cinco de la app
  (`app-*.webp`, en español) y seis del panel en los tres idiomas (`hoy.webp`, `hoy-en.webp`, `hoy-fr.webp`…). Hay
  que volver a tomarlas cuando cambien.

## Ilustraciones de propiedades

Mientras no haya fotos reales (S3, fase 2), cada propiedad del panel tiene una portada generada
(`shared/molecules/arch-cover`): escena SVG determinista por código, con tipo (torre, casa,
hotel), entorno guatemalteco (ciudad, colonial con volcán, playa, lago) y hora del día. Cuando
existan fotos, la portada quedará como respaldo si una foto falla.

## Fase 1 con la API real (2026-11-21)

* **Enlaces de correo** (`/restablecer`, `/invitacion`): el mismo panel partido del login (`app-auth-shell`). El token se quita de la barra de direcciones al leerlo. La invitación muestra el logo de la empresa, el rol y quién invita antes de pedir datos; si la persona ya tiene cuenta, solo pide su contraseña (y su código 2FA).
* **Mi perfil** (`/perfil`, pestañas por `?tab=`): datos, seguridad (contraseña con medidor de fuerza y 2FA con QR generado en el navegador, clave en grupos de 4 para copiar) y sesiones por dispositivo con "Esta sesión" marcada.
* **Modo plataforma**: "Administración ARGOS" aparece como una empresa más en "Elige una empresa" y en el selector de la barra superior, con el símbolo de ARGOS. Su menú solo tiene Empresas y Bitácora de plataforma; las rutas de empresa redirigen a `/plataforma`.
* **Configuración**: los módulos del plan son de solo lectura (check o candado); los roles se cambian en su tablero (ver "El tablero de un rol") y los permisos que la persona no tiene llevan candado.

## Fase 2 con la API real (2026-11-21)

Investigación (skill `argos-redesign`): páginas de ayuda públicas de Besty (ficha de anuncio),
Hospitable (tareas y equipo) y Breezeway (perfil de propiedad y plantillas), más el editor de
anuncios de Airbnb. Hostaway respondió 403, Hometime 404 y Guesty bloquea navegadores
automáticos: no se evadieron. Reglas en común que se adaptaron:

* La ficha se abre con identidad clara: volver, nombre y dirección, y un selector para saltar a
  otra propiedad ("Switch listing" de Besty).
* Secciones cortas con un resumen legible y "Editar" a mano (editor de anuncios de Airbnb), en
  vez de un formulario enorme siempre abierto.
* El acceso (llaves, códigos) vive aparte y dice quién lo ve (Breezeway separa el acceso del
  huésped del acceso del equipo).
* El checklist se arma con título, descripción y secciones con puntos, y se revisa como lo ve el
  colaborador ("Preview tasks" de Hospitable).
* Las personas asignadas van con avatar y en orden.

Decisiones:

* **Sin estado de hoy inventado.** Mientras no existan tareas, la lista muestra lo que sí se sabe
  y lo que le falta a cada propiedad para operar (sin asignados, sin checklist, sin acceso) como
  aviso en la portada y como chips de filtro. El estado del día vuelve cuando llegue la API de B.
* **Portada**: la foto subida (S3, firmada) o, si no hay, la escena generada con el entorno
  deducido de la zona (playa, lago, colonial, ciudad).
* **Edificios y Checklists son pestañas** de Propiedades (`?seccion=`), no pantallas sueltas.
* **Editor de checklist** en drawer ancho: secciones e ítems que se arrastran (y flechas para
  teclado y móvil), "Foto" y "Antes y después" como interruptores, y a la derecha la vista
  previa en un marco de teléfono. "Duplicar" crea una copia y la abre.
* **Ficha de colaborador** con la misma cabecera teal del drawer de Colaboradores; el horario se
  edita sobre una regla de 5:00 a 23:00 con barras por día.
* **Selector de personas** (`app-user-picker`): búsqueda, avatar, elegidas primero. Sirve también
  para propiedades (código en lugar de avatar).
* Íconos de control nuevos: `pencil`, `grip`, `camera`, `checklist`, `chevron-up` (mismo trazo).

## Fase 3 con la API real (2026-11-22)

Mantenimiento, Alertas e Inicio pasaron a datos reales con los patrones ya aprobados de la tabla
de abajo (columnas por estado de Linear para el tablero, una serie por gráfico de Stripe para
Indicadores). Decisiones:

* **El tablero solo arrastra para iniciar.** Asignar pide a quién, resolver pide qué se hizo y
  cerrar es de administración: esos pasos se hacen en la ficha, donde caben los datos. Arrastrar
  a otra columna que no sea "En curso" no hace nada.
* **Ficha de incidencia en drawer** con folio (#15), estado, urgencia, fotos del reporte y de la
  solución (etiqueta "Solución"), responsables, costo editable, "Qué se hizo" y una línea de
  tiempo en frases ("Sebas M asignó la incidencia · Ana López · nota"). Las acciones van fijas
  abajo y cambian con el estado.
* **Lugar**: el código de propiedad va en monoespaciada (TB-1102) y el nombre de edificio en la
  letra normal ("Torre Botánica · Edificio completo"); la mono solo se usa en códigos y folios.
* **Fotos** con `app-photo-picker` (miniaturas, quitar, máximo configurable) en el reporte y al
  resolver; los documentos del activo se adjuntan desde la ficha (PDF o imagen).
* **Indicadores**: el gasto dice su moneda en la etiqueta ("Gasto del mes (Q)"); la línea de
  resolución omite meses sin incidencias resueltas (dibujarlos en 0 h hundiría la tendencia) y,
  con menos de dos meses, lo explica en lugar de mostrar un punto suelto.
* **Inicio con datos parciales**: lo real (alertas, incidencias, preventivos, mapa, actividad) se
  muestra normal; lo que aún depende de tareas y reservas lleva la etiqueta "Muestra" y una nota
  arriba. Sin alertas de prioridad alta, el número grande del héroe pasa a ser el total ("2
  alertas activas · Ninguna de prioridad alta") para no mostrar un 0 bajo "Requiere tu atención".
* **Mapa**: las coordenadas reales se proyectan al mapa estilizado por cercanía a seis lugares
  dibujados (Atitlán, Antigua, zonas de la capital, Monterrico, Puerto San José); los pines que se
  enciman se reparten en círculo.
* **Campana**: abre una bandeja (`app-notification-tray`) con "Sin leer" y "Antes", marcar todo
  leído y enlace al panel de alertas. Mientras B no publique su API muestra la etiqueta
  "Simulado".
* **Alertas** sin "deshacer": reconocer y resolver son reales y el aviso explica que, si la causa
  sigue, el sistema la vuelve a levantar.
* Íconos de control nuevos (mismo trazo): `droplet`, `wrench`, `bolt`, `wind`, `plug`, `brush`,
  `sofa`, `file`, `upload` (categorías de activo y documentos).

## Fase 4 con la API real (2026-11-22)

Reservas (W-H1 a W-H6) pasó a datos reales sobre los patrones ya aprobados (multicalendario de
Guesty y Hostaway, ficha en drawer como Mantenimiento). Decisiones:

* **Calendario que llena el ancho**: muestra 24 días como mínimo y más si la pantalla da; las
  columnas se estiran para no dejar una franja vacía a la derecha. Arrastrar sobre días libres
  abre "Nueva reserva" con ese rango; la barra dice el canal por color y lo que falta por rayado.
* **Ficha con cuatro pestañas** (Huéspedes, Depósito, Inspecciones, Historial) y las acciones del
  estado fijas abajo (confirmar, check-in, check-out, cancelar con motivo, no llegó, reenviar).
* **Registro del huésped** en la misma ficha: documento y dos casillas de foto (frente y reverso).
  Las fotos no se muestran en miniatura: "Frente" y "Reverso" abren la URL firmada en otra pestaña y
  queda en la bitácora; abajo se dice cuándo se borran ("Se borran el 19 feb 2027").
* **Depósito como libro**: monto, recibido, devuelto, retenido y saldo arriba; movimientos con
  flecha y color abajo. El formulario solo ofrece lo que se puede hacer (recibir, retener, devolver)
  y sugiere el monto.
* **Hallazgos** con gravedad en chips, cargo al depósito y "Abrir incidencia en Mantenimiento" (el
  hallazgo enlaza a su incidencia).
* **Canales en tarjetas** con sus reglas en palabras ("Depósito de Q 1,200", "Entrada y salida
  automáticas") y los calendarios iCal en tabla con la última lectura o el error del canal.
* Íconos de control nuevos: `arrow-down`, `arrow-up` (movimientos) y `wallet` (depósito).

## Fase 5 con la API real (2026-11-23)

Nómina y disciplina (W-J2 a W-J5 y las pestañas de RRHH de W-D2) pasaron a datos reales. Referencias:
la nómina por período de Gusto y Rippling (lista de corridas con estado y total, y una planilla
donde se corrige antes de aprobar) y el expediente de BambooHR. Decisiones:

* **Períodos como filas con el líquido a la derecha**: nombre, fechas, estado y si paga aguinaldo o
  Bono 14. En móvil el estado y el monto bajan a su propia fila para no apretar el nombre.
* **Planilla tipo hoja**: una fila por colaborador, columnas con cifras tabulares y totales al pie.
  Solo en revisión las celdas son editables; lo corregido a mano se subraya y la fila dice "N
  cambios". Al cambiar días, horas o limpiezas la base se recalcula en vivo.
* **Barra de estado del período** arriba de la planilla con el líquido, el IGSS y solo las acciones
  que tocan (calcular, pasar a revisión, volver a borrador, cerrar, Excel, boletas). Cerrar pide
  confirmación con las cifras y dice qué va a pasar (correos, ya no se cambia).
* **Ficha de la línea** en drawer con la boleta como se va a imprimir, la explicación del Bono 14 o
  aguinaldo en palabras ("12 meses: 2 con nómina en ARGOS y 10 estimados") y el historial de
  correcciones.
* **Aviso de la fuente**: mientras no haya marcajes ni itinerario, la planilla dice que días y horas
  salen del horario y que las limpiezas se corrigen en revisión.
* **Disciplina** en tarjetas con el tipo en color, las fechas de suspensión, los adjuntos y el acuse
  (con la nota del colaborador) o "Esperando acuse".
* La boleta PDF repite la marca: banda teal con el nombre de la empresa, devengos y deducciones en
  dos columnas, líquido destacado y líneas de firma.

## Fase 6 con la API real (2026-11-23)

Facturación (W-O4), Integraciones, Planes (W-P2) y Suscripciones (W-P3) usan la API real; el Chat
(W-M1) usa datos simulados hasta la API de Persona B. Referencias: la facturación de Linear y Notion
(plan con uso y límites, historial de facturas), el centro de pagos de Stripe (suscripciones con
estado y cobros fallidos) y las bandejas de Airbnb y Front para el chat (lista, conversación y
contexto de la reserva). Decisiones:

* **Plan en la tarjeta teal** que ya existía: nombre, precio por ciclo, estado y barras de uso frente
  al límite (ámbar desde el 85 %); "sin límite" cuando el plan no tiene tope.
* **La deuda se dice arriba y con la acción al lado**: franja ámbar (pago vencido, con la fecha en que
  pasa a solo lectura) o roja (solo lectura) con "Pagar Q …". En todo el panel, el mismo aviso arriba
  del contenido lleva a Facturación a quien puede pagar y le dice al resto a quién acudir.
* **Cambiar de plan en un drawer** con mensual/anual, cada plan como tarjeta con límites y
  funcionalidades; el actual y los que no alcanzan para el uso quedan deshabilitados con el motivo, y
  se avisa qué módulos se apagarían. Confirmar dice cuánto se cobra.
* **Clave API visible una sola vez** en una franja con "Copiar" y "Ya la guardé"; la lista solo
  muestra el prefijo y el último uso.
* **Chat a tres columnas** (lista, conversación, reserva) que en móvil es lista o conversación con
  "volver". Burbujas teal para lo propio y blancas para lo recibido, separadas por día; no leídos con
  el color de acción; respuestas rápidas como chips sobre el campo de texto.
* **Suscripciones** con cuatro indicadores (al día, en prueba, vencidas, suspendidas) y una tabla
  ordenada por urgencia.

## Navegación flotante y color de acción (2026-11-22)

* **Sidebar flotante** (lo pidió Persona A): la navegación ya no ocupa una columna; es un panel teal
  que sale del botón de menú de la topbar, a la izquierda, igual que la bandeja de notificaciones
  sale de la campana a la derecha. En escritorio se asoma al pasar el cursor por el botón (140 ms) y
  se fija con un clic; se cierra al navegar, con Escape o con clic fuera. En móvil abre con velo. El
  contenido usa el 100 % del ancho y la topbar lleva el logo. Referencia: el sidebar que se asoma de
  Notion y Linear cuando está oculto.
* **Color de acción terracota (propuesta, por confirmar)**: el botón principal dorado con texto
  blanco daba 3.0:1 (no cumple WCAG AA para texto de 12–15 px) y competía con los secundarios teal
  sólidos. Se evaluaron cuatro opciones sobre pantallas reales (tablero
  `tablero-botones.png` en el scratchpad de la sesión): dorado actual, terracota, naranja vivo
  (3.0:1, se lee "promoción") y terracota con secundarios suaves. Quedó la última: principal
  `--color-action: #b5582a` (barro de las fachadas de Antigua, 4.8:1), secundarios en teal lavado
  con texto teal (10.8:1) y enlaces de acción en terracota. Un solo color sólido por pantalla, como
  Airbnb o Linear. El dorado sigue como acento de marca (indicador del menú, etiquetas, gráficos).

## Pantallas internas (fases 2 a 5)

Construidas con el skill `argos-redesign`. Lo que se tomó de cada referencia (patrones, no
diseños):

| Patrón | Referencia | Dónde |
| --- | --- | --- |
| Filas por persona, columnas por día y "Sin asignar" arriba; arrastrar para reasignar | Breezeway, Coast | Itinerario · semana |
| Columnas por estado con punto de color y contador; tarjetas solo con lo que decide el siguiente paso | Linear | Itinerario · hoy, Mantenimiento |
| Multicalendario: filas por propiedad, barras que empiezan y terminan a media celda, color por canal | Guesty, Hostaway | Reservas |
| Suministros con mínimo y alerta; reposición ligada a la limpieza | Hospitable, Turno | Inventario |
| Selector de período, cifras clave, una serie por gráfico y la tabla que explica el número | Stripe | Métricas, Indicadores |

Decisiones:

* **Pestañas con subrayado** (`app-tabs`) para las subpantallas de un módulo; el control
  segmentado queda para alternar vistas del mismo dato (semana/hoy, tablero/tabla).
* **Todo el estado de vista vive en la URL** (`?tab=`, `?ver=`, `?semana=`): se puede
  compartir un enlace a una tarea, una reserva o un período de nómina.
* **Mover o corregir pide motivo.** `ConfirmService.askReason` muestra chips con motivos
  frecuentes y "Otro"; el motivo queda en la línea de tiempo y en la bitácora.
* **Colores de canal** (Airbnb, Booking.com, Vrbo, venta directa) validados con la guía de
  visualización: banda de luminosidad, croma, separación con daltonismo y contraste. Barras
  tenues con borde de color y texto oscuro; las reservas por completar van rayadas.
* **Gráficos** (`app-bar-chart`, `app-line-chart`): una sola serie en teal, el dato a
  destacar en dorado, rejilla tenue, tooltip al pasar el cursor y tabla oculta para lectores
  de pantalla. Sin ejes dobles.
* **Parqueos como plano** del nivel, con la placa de cada espacio: así lo ve seguridad.
* **Áreas comunes con foto real** del área; la agenda del día marca en rayado las horas en
  que el área está cerrada.
* **Ilustraciones nuevas** (21 en total): `inventory`, `parking`, `pool` y `payroll`, en el
  mismo estilo. Se probaron a 40, 56 y 96 px sobre arena y menta.
* Los íconos de línea siguen en controles, navegación y en los stat tiles, como estaba
  aprobado.

## Íconos con volumen, mapa real y movimiento (2026-11-23)

Pedido: más íconos, elementos visuales y animación, y un mapa "mucho mejor". Referencias: la
iconografía dimensional de Airbnb (2025: objetos con luz, sombra y un brillo, animados), el mapa de
búsqueda de Airbnb (Google Maps apagado, marcadores en píldora con el dato, mini-pines y zoom arriba a
la derecha), los grupos con anillo por categoría de Mapbox, la tarjeta flotante sobre el mapa de
Airbnb, el alta de anfitrión de Airbnb (el tipo de espacio se elige por su ícono) y los tiempos de
microinteracción de Linear y Stripe (150–300 ms, hundido al presionar).

* **Íconos con volumen** (`app-dim-icon`, 19 objetos; retirados el 2026-12-27, ver "Todo el panel, sin ayuda de nadie"): casa, apartamento, habitación, edificio,
  llave (otro), cubeta, despertador, caja de herramientas, maleta, cono, balanza, caja, gafete,
  barras, calendario, sello, candado, alto y lupa. Luz arriba a la izquierda, sombra de contacto y un
  detalle dorado; pintan con degradados globales `#dg-*` (index.html). Cada uno tiene su gesto al
  pasar el cursor por él o por su tarjeta: ventanas que se encienden, despertador que suena, maleta
  que salta, balanza que se mece, burbujas en la cubeta. Reemplazan el patrón "ícono de línea en
  cuadrito pastel" en los 23 indicadores, en las alertas del Inicio y en los estados vacíos; marcan
  el tipo en las tarjetas de propiedad (placa sobre la portada), en la ficha, en el mapa y en el alta
  (cuatro tarjetas con ícono en lugar del segmentado). Los íconos de línea siguen en controles y
  navegación.
* **Mapa del Inicio con geografía real**: centro y sur de Guatemala proyectados desde coordenadas
  (costa, canal de Chiquimulilla, Atitlán y Amatitlán, ocho volcanes con cara iluminada y en sombra,
  Fuego y Pacaya con humo, curvas de nivel, sombreado de la sierra, seis ríos, CA-1, CA-9, CA-2 y
  RN-14 con escudos, ciudades y, al acercar, calles de Antigua y la capital y lugares como el Parque
  Central, el Arco o el aeropuerto). Las propiedades van en sus coordenadas (o las de su edificio).
  La cámara vuela de la región a tus propiedades al cargar; se arrastra, se acerca con Ctrl + rueda,
  doble clic, pellizco o los botones, y "Ver todas" reencuadra. Los pines cercanos forman un grupo
  con anillo de estados que se separa al tocarlo; los de un mismo edificio, una píldora con su nombre.
  Cada propiedad es una píldora con su ícono, código y estado (la incidencia late). Tarjeta flotante
  con portada, tipo, lugar, estado e incidencias, o la lista de un edificio. Los estados filtran, hay
  atajos por zona y escala en km. Sin dependencias ni teselas externas.
* **Movimiento**: los botones se hunden al presionar (faltaba `transform` en su transición); los
  íconos entran con rebote y las barras de las gráficas crecen; pines, tarjeta y lista del mapa
  entran escalonados. Todo respeta "reducir movimiento".



## Segunda vuelta: navegación visual, mapa real, 3D y dibujo (2026-11-24)

La primera vuelta se sintió "monótona, apagada y con mucho texto". Cambios:

* **Barra de secciones** bajo la topbar (ref. la barra de categorías de Airbnb): cada módulo con su
  ícono con volumen sobre el nombre, halo de su color al pasar el cursor y en la activa, subrayado.
  Siempre a la vista; se compacta al bajar; flechas o desliz cuando no cabe. El **menú** pasó de lista
  oscura a cuadrícula clara de mosaicos de color por área (como la biblioteca de apps de iOS).
* **Mapa real**: Google Maps 3D fotorrealista (volcanes, calles y edificios en relieve) cuando el
  backend tiene `ARGOS_GOOGLE_MAPS_KEY`. La cámara vuela de la región a tus propiedades; al tocar
  una baja inclinada y gira alrededor; "Recorrido" pasea por todas; satélite o mapa. Un marcador
  por edificio. Sin clave, o si Google la rechaza, el mapa ilustrado. El mapa ocupa todo el ancho.
* **Cosas que salen de la pantalla**: los íconos de los indicadores sobresalen por arriba de su
  tarjeta, la campana de "Requiere tu atención" sale del bloque y suena, el saludo lleva sol o luna
  flotando; indicadores y tarjetas de propiedad se inclinan en 3D siguiendo el cursor (directiva
  `appTilt`, ref. tarjetas de Apple TV) con brillo, y lo marcado `.pop` se adelanta.
* **Portadas en dibujo** (urban sketching): acuarela con bordes irregulares corrida respecto de la
  tinta, línea temblorosa, rayado en el suelo y grano de papel, todo con filtros SVG. Sin la paleta
  de noche (la acuarela pide papel claro).
* **Itinerario** (ref. los eventos de Google Calendar): cada tarea es un bloque del color de su
  tipo con su ícono con volumen; insignia de estado (retrasada late en rojo, en curso con barra de
  avance, finalizadas atenuadas), leyenda de tipos, "Hoy" marcado y tareas por día.
* **Favicon** con borde claro (se leía como un cuadro en pestañas oscuras) y versión en el enlace
  para que el navegador no use uno guardado. Juego completo generado del SVG: `favicon.ico`
  (16/32/48), `favicon-32.png`, `favicon.svg` y `apple-touch-icon.png` (180, iOS no acepta SVG).
* **Menos texto**: el aviso de datos de muestra pasó a una etiqueta con detalle al pasar el cursor;
  se quitaron la frase bajo el saludo y la ayuda del mapa.



## Tercera vuelta: mapa 3D vectorial e inventario visual (2026-11-24)

* **Mapa del Inicio en 3D vectorial** (modo `ROADMAP` de `Map3DElement`, esquema claro): calles
  limpias, edificios en volumen e íconos de lugares; se lee como ilustración animada y no como foto.
  "Satélite" queda como segunda opción. El fotorrealista de entrada se sentía oscuro y, al bajar a
  una propiedad de costa, la cámara terminaba mirando solo mar. El mapa ya no ocupa media pantalla:
  alto entre 320 y 440 px (400 en celular). Al tocar una propiedad la cámara baja a ~1 km inclinada.
  Pendiente: un estilo propio en Google Cloud (Map ID) para ocultar los íconos de comercios.
* **Inventario · Artículos** pasó de tabla de cinco columnas a lista visual (ref. Sortly y la vista
  de inventario de Shopify): cada artículo con el objeto de su categoría (íconos con volumen nuevos:
  toallas, amenidades, taza de café y llave), categoría en píldora de su color, un medidor de nivel
  con la marca del mínimo y el estado en palabras ("Agotado", "Bajo mínimo", "En orden"). Lo que falta
  sube primero y lleva una barra de color a la izquierda; se puede ordenar por nombre o existencia.
  En celular, el estado ("faltan 8") reemplaza a la categoría.
* **Mapa sin giro:** al tocar una propiedad la cámara baja y se queda quieta (el giro alrededor
  distraía).
* **Mantenimiento** con el mismo patrón de lista visual. *Activos*: objeto de su categoría (nueve
  íconos con volumen nuevos: minisplit, gota, foco, elevador, cámara, rodillo, lavadora, llave
  inglesa y sofá), lugar, estado en píldora de color, lo abierto y el preventivo como cuenta atrás
  ("En 58 d", "Toca hoy", "Vencido hace 3 d"); lo que falla sube primero. *Incidencias* en
  tabla: barra con el color de la urgencia, objeto del activo, estado, responsable con avatar y
  edad; las cerradas se atenúan al final. Las tarjetas del tablero también llevan el objeto.
  *Preventivos*: el objeto del activo en "Lo que toca" y en miniatura en los días del calendario.
  *Proveedores*: cada tarjeta con el objeto de su especialidad (la categoría más común de sus
  activos o, si no tiene, la que sugiere su tipo de servicio).

## Menú dibujado a tinta (2026-12-06)

Lo pidió el cliente tras la demo del 4 de diciembre, y Persona A estuvo de acuerdo: "no quiero los
íconos arriba, para eso es el sidebar" y "íconos más dibujados, como con tinta o dibujo".

* **Sin barra de secciones.** Se quitó `app-nav-bar` (la fila de íconos bajo la topbar). La
  navegación vive solo en el panel flotante (`app-sidebar`), y el contenido gana esa altura.
* **Íconos a tinta** (`app-ink-icon`, empezó con 18 dibujos: sol para Inicio, casa, portapapeles, caja, llave
  inglesa, maleta, sombrilla, carro, globo de chat, personas, gafete, gráfica, campana, libreta,
  engrane, edificio, boleto y tarjeta). Cada uno es un trazo de pluma de grosor variable
  con una mancha de color corrida debajo, como una impresión riso. La sección activa lleva además un
  trazo de marcador de su color. Al pasar el cursor, el dibujo hace un gesto corto (se apaga con
  `prefers-reduced-motion`).
* **Referencias:** el estilo hand-drawn de Streamline (trazo con variaciones naturales, como tinta
  real), las ilustraciones de Mailchimp y la guía hand-drawn UI de daisyUI. El trazo y la mancha se calculan con una semilla fija en
  vez de un filtro SVG en vivo, así pesan poco y no cambian entre corridas. Reglas en común:
  1. Un solo grosor base con variaciones, nunca línea mecánica.
  2. Color en mancha desplazada, no relleno exacto.
  3. Pocos detalles, para que se lea a 24 px.
  4. La misma mano en todo el juego.
* **Tablero de opciones:** tinta y color, marcador y lápiz, cada una sobre los mosaicos reales a
  24, 32, 48 y 72 px. Se eligió *tinta y color*, porque el marcador perdía detalle a 24 px y el
  lápiz se leía débil sobre crema.
* **Cómo se hace:** el generador vive en `.claude/skills/argos-redesign/scripts/ink-icons/`.
  * `shapes.mjs`: las formas.
  * `ink.mjs`: el trazo y la mancha.
  * `render.mjs` y `board.mjs`: el tablero.
  * `emit.mjs`: escribe `shared/atoms/ink-icon`.
  
  Para un ícono nuevo, se dibuja en `shapes.mjs` y se corre `node emit.mjs`. El archivo del átomo no
  se edita a mano.

## Fase 7: lo que pidió el cliente en la demo (2026-12-06)

Las seis peticiones de la demo, en la web y con la API real salvo Itinerario y Chat, que siguen con
mock hasta que Persona B publique su API.

### RRHH · Solicitudes y Turnos

Referencias: BambooHR (saldo en la solicitud y FAQ de tiempo libre), When I Work y Homebase. Reglas
en común que se adaptaron:

1. **El saldo antes y después de aprobar.** Cada solicitud de vacaciones dice "Tiene N días · si
   apruebas, le quedan M".
2. **Quién más falta esos días.** La tarjeta avisa "También fuera: …" con los compañeros del área
   ausentes esas fechas, y la ficha los lista bajo "También fuera esos días".
3. **Decidir desde la bandeja.** "Aprobar" y "Rechazar" van en la tarjeta. Al rechazar se pide el
   motivo (con motivos frecuentes a un toque), que la persona ve en la app. La ficha completa
   queda en un drawer (`?solicitud=`).
4. **El tiempo libre dentro de la cuadrícula de turnos.** Turnos es una tabla de personas × días con
   el código del turno de cada día. Las vacaciones, los permisos de día completo y los de horas se
   pintan en la misma celda, con su leyenda.

Detalles:

* **Solicitudes va primero.** Lleva la cuenta de pendientes, y el subtítulo dice "N solicitudes por
  decidir".
* **Rotación** (`?rotacion=`): un drawer con "Día 1 del ciclo", los días del ciclo y una vista
  previa de 14 días ("Así queda"). Trae plantillas de uso común en Guatemala (5×2, 2-2-2,
  4 noches · 4 libres, 24×48), que solo se ofrecen si existen esos turnos. "Volver a su horario
  semanal" quita la rotación.
* **Turno nuevo o editado** (`?turno=`): nombre, código de hasta 3 letras, hora de entrada y de
  salida con la duración en texto, y color. El color elige solo el primero que no esté en uso.
* **Por área:** el ama de llaves y el jefe de mantenimiento solo ven y aprueban a su área. El filtro
  de área se oculta cuando solo hay una visible.
* En celular, las tarjetas de solicitud pasan los botones abajo a todo el ancho.

### RRHH · Evaluaciones (2026-12-22)

Cuatro formatos en papel del cliente pasados a formularios que arma cada empresa. Decisiones:

* **El resultado manda.** En la lista, el puntaje con su nivel y su barra van a la derecha; "interna" queda
  en gris en la misma línea y solo "Esperando acuse" lleva color. A un lado, sin tarjeta, quién lleva más
  tiempo sin evaluación.
* **El puntaje en vivo** (`app-score-track`): una barra con un corte donde empieza cada nivel, fija en el
  pie del formulario. Dice cuántas respuestas faltan y, al completar, el nivel.
* **Dos formas de calificar.** Si cada valor tiene descripción, se lee la rúbrica completa y se toca la que
  corresponde; si no, una fila de números de menor a mayor. En la ficha, lo que sacó el máximo va en gris
  y lo que bajó, en negrita.
* **Plantillas de ARGOS** separadas de los formatos propios, sin tarjeta y con un filete: se prueban antes
  de copiarlas. "Ya la tienes" reemplaza al botón.
* **Editor con el formulario al lado** (`?formato=`): lo que se escribe se ve y se puede probar con su
  puntaje. El error va en el pie, junto al botón. En el celular, la prueba queda debajo.
* Sin ilustraciones en los vacíos: una frase y el botón que sigue.

### Mantenimiento · Cronograma

Referencias: la vista Workload de MaintainX, los preventivos de UpKeep y el calendario de Limble.
Reglas en común:

1. **Lo que falta programar al lado del calendario.** La bandeja "Sin programar" está ordenada por
   urgencia.
2. **Soltar una orden en un día le pone fecha y responsable.** Se arrastra desde la bandeja o se
   usa el botón "Programar", que abre `?programar=`. Ahí se elige el día (con atajos Hoy, Mañana,
   Pasado mañana y En una semana), quién va (con su carga abierta), el proveedor y una nota.
3. **Mover reprograma.** Una orden arrastrada a otro día cambia de fecha. Si se arrastra de vuelta a
   la bandeja, sale del cronograma. Los días pasados no aceptan nada.
4. **Los preventivos se proyectan y se distinguen.** Cada plan activo aparece cada `frequency_days`
   con borde punteado y la palabra "Preventivo". Lo atrasado lleva un filete rojo.

Detalles:

* **Semana:** siete días corridos desde hoy, no de lunes a domingo, porque un domingo la semana se
  veía vacía. En celular es una sola columna, y los días vacíos dicen "Libre" en compacto.
* **Mes:** fichas por día con "+N más". Al tocar un día se abre su semana.
* **Bitácora de la orden:** muestra "la programó para el martes 8 de diciembre" o "la quitó del
  cronograma".

### Itinerario · Hoy en orden de salida

El cliente explicó que no se puede fijar "primero la 101": se limpia en el orden en que salen los
huéspedes. La vista Hoy dejó de ser un tablero por estado y pasó a una **cola de cuatro carriles**:

1. **Por salir:** "Sale a las 11:00" o, si ya pasó la hora, "Debía salir a las 11:00", con el botón
   "Ya salió".
2. **Listas para limpiar:** numeradas en el orden en que salieron ("Salió a las 9:40").
3. **En limpieza:** "Desde las 10:05".
4. **Terminadas:** con la validación de quien supervisa.

En cada tarjeta, el límite dice "Llega otro a las 15:00" o "Antes de las 14:00", en rojo si ya
venció. Desde la tarjeta se asigna a alguien sin abrir la ficha. La lista de tipos del filtro
depende del rol: el ama de llaves ve limpieza e inspección, y el jefe de mantenimiento ve
mantenimiento.

### Chat · Fotos y videos

* El clip (ícono de cámara), pegar del portapapeles o elegir archivos: hasta 10 por mensaje, fotos
  de hasta 15 MB y videos de hasta 100 MB. Antes de enviar se ven en una tira con miniaturas y "×"
  para quitar.
* **En el mensaje:** una foto sola va en 4:3 (así el chat no salta al cargar). Varias van en una
  cuadrícula con "+N" en la última.
* **Visor a pantalla completa:** se maneja con flechas y Esc, y trae "Abrir original".
* La vista previa de la conversación dice "Foto", "N fotos" o "Video".

## Rediseño de experiencia: cabeceras, pestañas, Propiedades e Inicio (2026-12-07)

El usuario pidió más experiencia de uso: cabeceras con mucho espacio y poco que leer, pestañas
mejores, Propiedades jerárquica ("edificio XXXX con habitaciones X1, X2, X3") y un Inicio
rediseñado. Antes de diseñar se revisaron sistemas de diseño y productos del rubro.

**Fuentes consultadas.**

* Cabeceras: Shopify Polaris (Page), Atlassian Design (Page header), GitHub Primer (PageHeader y
  UnderlineNav).
* Pestañas: NN/g "Tabs, Used Right" y Material 3 (tabs).
* Indicadores: NN/g "Dashboards: Making Charts and Graphs Easier to Understand" (atención
  preatentiva).
* Inicio y operación: anuncios de Airbnb para anfitriones (mayo 2025: la pestaña Hoy) y
  comentarios de anfitriones sobre Hoy en su comunidad; Breezeway.
* Edificios con unidades: Guesty (multi-units y sus artículos de ayuda), Hostaway (listings
  multi-unit), Mews (reporte de estado de espacios por piso) y Cloudbeds (housekeeping).
* Skills instaladas y aplicadas: `frontend-design` (Anthropic) y `web-design-guidelines` (Vercel).

**Reglas en común que se adoptaron.**

1. **Cabecera de una línea.** Va un título corto, las acciones a la derecha y, debajo, cifras
   cortas en lugar de una frase. La etiqueta en mayúsculas sobre el título ya no se muestra.
   `app-page-header` es una banda blanca a todo el ancho de unos 100 px (antes ~230). Las cifras
   llegan en `facts` o se sacan del subtítulo con " · ". Lo que pide atención va en ámbar con un
   punto; en móvil solo queda la primera cifra y las de alerta.
2. **Pestañas dentro de la banda**, como el UnderlineNav de Primer: `<app-tabs headerTabs>`.
   Se manejan con las flechas, Inicio y Fin (tabindex itinerante); el contador es texto discreto
   y el de atención va en terracota. En móvil se desplazan con un difuminado en el borde.
3. **Fichas anidadas** (propiedad, colaborador) usan la misma banda con ruta arriba
   (`headerCrumbs`), miniatura o avatar a la izquierda (`headerLead`) y estado en `headerMeta`.
   Se quitaron la portada de 300 px, el bloque oscuro y las cuatro tarjetas de datos: las
   pestañas pasaron de ~740 px a ~230 px desde arriba.
4. **Propiedades por edificio.** Es la vista de inicio (`?vista=` vacío; `fotos` y `tabla` siguen
   disponibles). Cada edificio muestra su miniatura, dirección y cifras (unidades, sin acceso,
   inactivas). Debajo va una grilla de fichas de unidad (`app-unit-tile`): el número grande
   ("1102", "Hab. 3", "8C"), el código y lo que falta. Las casas sin edificio van al final.
   Una ficha punteada "Agregar unidad" abre el alta con el edificio, el tipo más común y el
   prefijo del código ya puestos. La pestaña Edificios desapareció: el alta y la edición de
   edificios se hacen desde aquí (`app-building-drawer`), y `?seccion=edificios` cae en esta
   vista.
5. **Inicio como "Hoy".** Así quedó la página:
   * La cabecera lleva el saludo, la fecha, los equipos en campo y "Nueva tarea" / "Reportar
     incidencia".
   * Los cuatro indicadores van en una sola franja enlazada, con un color solo cuando algo pide
     atención.
   * "Requiere tu atención" es una lista corta con su acción. Reemplaza al hero oscuro con
     radar, que ocupaba media pantalla para tres filas.
   * "Hoy en tus propiedades" muestra cada edificio con sus unidades teñidas por estado. Solo se
     tiñe lo que importa (incidencia en rojo, en limpieza en ámbar, ocupada en teal); las listas
     quedan en blanco. El mapa pasó a ser una vista alternativa que se recuerda por navegador.
   * Siguen la actividad, mantenimientos, cumplimiento y ranking.
   * En móvil el orden es por prioridad: atención, propiedades, actividad y lo demás.
   * La página bajó de ~2 400 px a ~1 800 px en escritorio y de ~4 100 px a ~3 400 px en móvil.
6. **Densidad.** Las fotos grandes quedan solo en la vista Fotos de Propiedades (ahora en cuatro
   columnas a 1280 px). Lo demás usa miniaturas.

**Señales de "hecho con IA" según `frontend-design`, que siguen en el sistema** (pendientes de
decisión del usuario; no se cambiaron por cuenta propia):

* El fondo crema con acento terracota es justo la combinación que la skill marca como genérica.
* Los textos con varias partes unidas por " · " siguen en algunas filas (metadatos de alertas,
  mantenimientos, actividad). Las cabeceras ya no los usan.

## Segunda vuelta de Inicio: menos texto y más suave (2026-12-07)

El usuario vio la primera vuelta y dijo que Inicio tenía "demasiado texto", que "no se ve tan
suave" y que los íconos eran "demasiado AI slop". Con `frontend-design` se encontraron las causas:

* seis tarjetas blancas iguales con borde (el kit de tarjetas de cualquier SaaS);
* íconos 3D con brillo tipo emoji (`app-dim-icon`: balde, despertador, caja de herramientas);
* un código y un texto de estado en cada ficha de unidad, y una nota bajo cada número;
* la etiqueta "Muestra" repetida en cada sección y entradas escalonadas en todos los bloques.

**Lo que se hizo.** Un solo elemento con fuerza y lo demás en silencio:

* **Cifras del día sueltas sobre el fondo**, sin caja ni notas. Cada una lleva su dibujo a tinta,
  del mismo juego que el menú (se dibujaron `broom` y `clock`). Limpiezas lleva una barra con lo
  terminado y lo que está en curso, que reemplaza a la dona de cumplimiento.
* **Postales de edificio** como protagonista: la ilustración a acuarela y tinta, el nombre y las
  unidades como fichas teñidas por estado (lista en blanco, ocupada en teal, en limpieza en ámbar,
  incidencia en rojo). Una leyenda arriba dice cuántas hay en cada estado; en cada ficha va solo
  el número. En móvil van una debajo de otra, con el dibujo de lado.
* **Pendiente** en filas blancas suaves, con el dibujo a tinta, la primera parte del aviso en
  negrita, la acción y un check para reconocer.
* **Actividad con caras**: "María Ramos empezó la limpieza de…". Lo que hace el sistema lleva
  el cuaderno de la bitácora. Se muestran seis; el resto está en la Bitácora.
* **Mantenimientos** como hojas de calendario; solo lo vencido o lo que toca pronto lleva una
  palabra de color.
* **Equipo** como fila de caras con nombre corto y puntaje; quien va primero lleva un aro dorado.
* Los títulos de sección van sobre el fondo, sin tarjeta. "Muestra" queda solo en la cabecera, y
  se quitaron las entradas escalonadas.
* Se borraron `today-rack` y `compliance-donut`, y la variante `rack` de `app-unit-tile`.
* La bitácora ya no dice "Diego registró una solicitud de Diego".

**Tercera vuelta, el mismo día: "le falta jerarquía a la información".** En la segunda vuelta
todas las secciones pesaban lo mismo: el mismo título, el mismo tratamiento y ninguna entrada
clara. Se ordenó en tres niveles, como recomienda NN/g para dashboards (lo importante arriba a
la izquierda y agrupado por prioridad) y como hacen el Hoy de Airbnb y Breezeway:

1. **El día y lo que pide acción** (columna principal, arriba). `app-today-summary` es la única
   tarjeta grande. La cifra que manda son las limpiezas terminadas, a 48 px, con la barra del día
   partida en terminadas, en curso y retrasadas (en terracota). Al lado y más chicas van
   incidencias, llegadas y equipos en campo. Debajo va Pendiente, con títulos de 21 px y el
   contador en terracota.
2. **Las propiedades**: las postales, cuatro por fila en escritorio.
3. **El contexto** (columna lateral de 320 a 360 px; en móvil va al final): Actividad,
   Próximos mantenimientos y Equipo. Los títulos son de 14,5 px, sin tarjeta, separados por un
   filete, y los enlaces van en gris.

Los equipos en campo salieron de la cabecera, porque ya están en el resumen. La página bajó de
~1 500 a ~1 200 px en escritorio.

**Pendiente:** el veredicto del usuario sobre esta vuelta.

## Marca por empresa (2026-12-22)

El cliente pidió ver su marca en el panel. Una empresa puede poner su logo y su paleta en
Configuración → Marca; si no lo hace, todo queda con el aspecto de ARGOS.

* **Cuatro colores, no veinte.** La empresa elige principal, botones, acento y fondo. El resto
  (fondos suaves, bordes, grises, sombras, trazo de los dibujos) sale de ellos con `color-mix` en
  `argos-tokens.css`, bloque `:root[data-brand]`. Así una paleta corta no rompe ninguna pantalla.
* **Los estados no se personalizan.** Éxito, aviso, peligro y atraso significan lo mismo en todas las
  empresas. Con la primera marca probada, los botones quedaron del mismo azul que "terminadas" y las
  retrasadas dejaron de distinguirse en la barra del día; por eso existe `--color-attention`.
* **Se revisa el contraste.** Principal y botones necesitan 4.5:1 sobre blanco. Si no llegan, el campo lo
  dice y ofrece el tono más cercano que sí sirve. La API aplica la misma regla.
* **"Con tecnología de ARGOS".** `app-company-lockup` pone el logo de la empresa, un filete y la firma. En
  pantallas chicas la firma va al pie del menú, para no apretar la barra.
* **Dónde no aplica:** landing, acceso y administración de ARGOS. Ahí la marca es ARGOS.
* **Entre Arenas** (hasta el 2026-12-27 la usaba Garrent, que ahora lleva la de ARGOS) usa su guía: Space Cadet `#12304E` en títulos y botones, Weldon Blue
  `#709AA4` de acento y fondo `#F4F3F2`, sacado de su Silver Sand. Se probó un botón `#4D7480` (Weldon
  Blue oscurecido) y se descartó: no es un color de la guía y contrasta menos.

## Configuración: leer primero, editar por partes (2026-12-22)

El usuario rechazó Configuración ("no me gusta") y aprobó la pestaña de suscripción. Las cuatro pestañas
eran formularios siempre abiertos en tarjetas iguales y una matriz de permisos.

**Referencias.** De la guía de ajustes de Shopify (Polaris), la descripción a la izquierda y el contenido a
la derecha. De las guías sobre roles consultadas, un resumen de solo lectura para entender el rol y las
casillas, agrupadas por área, solo para editarlo.

* **Se lee, y se edita una cosa a la vez.** Cada dato es una fila con "Editar"; se abre en su lugar, con su
  propio Guardar. Al guardar solo viaja lo que cambió (`changedFields`).
* **Empresa abre con el horario de la estancia** (`company-stay`), porque es lo que mueve la operación:
  una línea del día con la salida, el tiempo para limpiar, la entrada y el aviso a seguridad. Se mueve al
  escribir. Si las horas quedan muy juntas se separan para no encimarse, y en una franja angosta queda solo
  la duración.
* **El mensaje al huésped se ve como le llega**, con las variables llenas y resaltadas. Se insertan con un
  botón, sin escribir llaves a mano.
* **Roles se lee en frases**: qué puede y qué no puede hacer, por área (`roleSummary`). El detalle está en "Ver cada
  permiso" y las casillas salen solo al editar un rol propio. Van por jerarquía, no por orden alfabético.
* **Marca** junta la vista previa y los colores en un bloque; los logos van debajo.
* **Integraciones** dice por dónde entran reservas (tu sitio web; Airbnb, Booking y otros).
* **Precio "—"** donde aún no hay precio, con una sola nota al pie: "Los precios están por definirse: por
  ahora no se cobra nada."

### Con el lenguaje de la landing (2026-12-27)

Funcionaba, pero el usuario la veía "muy monótono y blanco y aburrido" y pidió más íconos. Una primera vuelta
con bloques tipo bento en colores pastel y dibujos grandes le gustó, pero "no está profesional": quería el nivel
de la landing, sin tanto blanco. Lo que cambió entre una y otra:

* **La vida sale de una foto, no de muchos colores.** Cada pestaña de lectura abre con `app-lead-panel`: una foto
  real bajo un velo del color principal, título grande y una acción. En Empresa es el horario, con las horas
  grandes sobre el cuarto que se limpia entre las dos; en Roles, el trabajo de ese rol; en Integraciones, el lugar que se reserva.
* **Un solo color profundo**, el de la empresa. Con la marca de Garrent todo pasa a su azul sin tocar nada. El
  naranja queda para la acción.
* **Filetes en vez de cajas** para lo que se lee (datos, permisos), con el título de sección en `.section-title`.
* **Un bloque oscuro cierra** Empresa (Módulos) y Marca (Logos), como los precios de la landing: lo que la empresa
  usa va en blanco y lo que le falta se queda en el color.
* **Los dibujos a tinta son acentos** de 26 a 40 px. Sobre color, su trazo pasa a blanco (`.on-dark`; lo que va
  en blanco ahí dentro lleva `.on-light`).
* **Contraste medido** sobre la foto real a 390, 1440 y 2504 px: 4.5:1 o más en textos y 4:1 en las horas grandes.
  En móvil el velo es parejo, porque el texto ocupa todo el ancho.
* **Las fotos son de Unsplash**: las de Commons exigen el crédito a la vista.
* El ejemplo técnico de Integraciones queda abierto en su propia columna.

* **Las pestañas llevan dibujo** (`ink` en `app-tabs`): el usuario vio la fila de solo texto y pidió íconos. En una fila
  lo llevan todas o ninguna; por ahora, solo Configuración.

### El tablero de un rol (2026-12-27)

Roles y permisos seguía siendo texto y casillas: "súper triste, no hay elementos visuales". Son 61 permisos; en una
lista larga nadie entiende qué puede hacer una persona. La referencia es la elección de servicios de un anuncio en Airbnb.

* **Un tablero con los 13 módulos dibujados** (`app-role-board`), cada uno con una barra de cuánto puede: todo, una parte
  o nada. Siempre en el mismo orden y lugar, así que al pasar de un rol a otro se ve qué cambia.
* **Al tocar un módulo se abre lo que puede hacer ahí**, y aparte lo que no. Sin tocar nada, abre donde ese rol más puede
  hacer. En el teléfono se abre debajo de la fila tocada; con más ancho, al final, para que nada se mueva.
* **Cada permiso tiene su objeto**: un sello para validar, una puerta para el check-in, un cono para bloquear un parqueo.
  Se dibujaron 12 (`app-ink-tool`), aparte de los del menú para no cargarlos en el arranque.
* **Un módulo entero se ajusta de un toque**: Nada, Solo ver o Todo.
* **La portada lleva las caras** de quienes tienen el rol.
* **Nuevo rol** elige el de partida entre fichas dibujadas en vez de una lista desplegable.

El diseño gustó, pero al abrirlo en producción la pregunta fue "¿dónde se editan las cosas?". Los roles que trae ARGOS
estaban bloqueados y los propios se editaban con un botón arriba a la derecha. El pedido: que cualquiera pueda operarla,
según sus permisos, sin depender de nosotros. Las decisiones:

* **No hay modo de edición.** Quien puede cambiar un rol ve sus permisos como interruptores desde que entra. Al tocar uno
  aparece abajo una barra que dice con palabras qué le da, qué le quita y a cuánta gente le cambia, con Descartar y
  Guardar cambios (`app-role-save-bar`).
* **Los roles que trae ARGOS también se ajustan**, y "Volver a como venía" los deja como de fábrica. Se queda fijo solo
  Administrador, para que ninguna empresa se quede sin quien la maneje; la pantalla lo explica y ofrece crear uno parecido.
* **Un permiso trae los que necesita.** "Crear reservas" sin "Ver reservas" no servía de nada, y "Solo ver" en Itinerario
  lo dejaba vacío. Ahora se prenden o se apagan juntos y se dice cuáles (`setPermission`).
* **El rol se da ahí mismo**: el panel de personas dice quién lo tiene y lo da a alguien más, sin ir a Colaboradores.
* **Todo se deshace** desde el aviso. Se pregunta antes solo si hay algo que perder: salir con cambios, volver a como venía,
  borrar un rol o quitarse uno mismo el permiso de cambiar roles.
* **Lo que no se puede dice por qué**: un rol que puede más que quien mira, un permiso con candado, un rol con gente que se
  quiere borrar (lleva a cambiarla).
* **Entra quien tenga solo "Editar roles y permisos".** Antes Configuración no le aparecía. Cada quien ve solo sus pestañas.

## Todo el panel, sin ayuda de nadie (2026-12-27)

Pedido: "que la web sea a prueba de bobos, la cosa más intuitiva del mundo", con el lenguaje visual aprobado en la landing y
Configuración, y animación donde faltaba. La regla es una: **quien tiene el permiso lo hace solo, sin preguntarle a nadie**.

### Empezar

* **Inicio guía a una empresa nueva** (`app-first-steps`): propiedad, equipo, lista de limpieza, reservas y logo. Son cinco
  pasos porque una guía de tres a cinco es la que se termina ([Appcues](https://www.appcues.com/blog/user-onboarding-guide),
  [Userflow](https://www.userflow.com/blog/the-ultimate-product-onboarding-checklist)). Cada uno abre ya el formulario que lo
  resuelve. "Ahora no" la deja en una línea. Los pasos los manda la API, solo los que esa persona puede hacer.
* **Un módulo sin usar no enseña ceros** (`app-module-start`): dice qué se gana, tiene el botón que lo echa a andar y tres
  dibujos con lo que pasa después. Si a la persona no le toca crearlo, dice a quién pedírselo.
* **Un vacío lleva una acción** (`app-empty-state` con `ink`): título que dice qué hacer, una frase y un solo botón
  ([Shopify Polaris](https://polaris.shopify.com/components/layout-and-structure/empty-state)). El de arriba se esconde
  mientras tanto, para que no haya dos iguales.

### Hacer

* **Lo que la API permitía y la web no**: crear, editar y cerrar áreas comunes; agregar parqueos de una vez ("20" da P-01 a
  P-20), editarlos y quitarlos; crear, renombrar y quitar bodegas.
* **Los formularios vienen llenos** con lo más usado. Un área se crea eligiendo qué es; abajo, una frase dice la regla que
  queda ("Un huésped puede reservar 1 hora entre las 08:00 y las 20:00…"). El código de un artículo sale de su nombre.
* **Un ajuste de inventario pregunta cuántos contaste**, no la diferencia con signo.
* **Conectar Airbnb o Booking dice dónde está el enlace**, paso a paso, según el canal elegido.
* **Quitar se deshace** desde el aviso, y lo que no se puede dice por qué: "Primero libera el vehículo que tiene asignado".

### Leer

* **Nombres antes que códigos**: propiedad, unidad y persona por su nombre; el código, pequeño al lado.
* **Palabras de la calle**: "Quién tiene qué" (custodias), "Diferencias" (discrepancias), "Yo la atiendo" (reconocer),
  "Traer reservas ahora" (sincronizar iCal), "Enlace del calendario" (URL de exportación), "Avísame si baja de" (mínimo).
* **La bitácora cuenta qué cambió** en palabras, antes y después. La IP, el equipo y el JSON quedan en "Datos técnicos".
* **El mismo dato dice lo mismo en todas partes.** Si una tarea va tarde lo decide la API y se muestra igual en Inicio y en
  el Itinerario, con la razón: "Debía empezar a las 08:00". "Equipo hoy" cuenta lo de hoy, no la semana.
* **Sin datos se dice con palabras**: "Hoy no hay tareas" en vez de "0 de 0"; "Nadie tiene ficha laboral en estas fechas",
  con el botón a Colaboradores, en vez de una nómina vacía.
* **Un botón de cancelar dice qué cancela** ("Cancelar reserva"). En la pregunta que sigue, el que no hace nada es "Volver":
  antes salían juntos "Cancelar" y "Cancelar reserva". Si falta el motivo, dice "Elige uno para seguir".
* **Un solo botón naranja a la vista.** En una lista, el de cada fila va en verde suave.
* **Pestañas con dibujo** en todas las pantallas con secciones, como en Configuración.
* **Los íconos 3D se fueron** (`app-dim-icon`): todo lo que representa algo va a tinta.

### Movimiento

Cada una dice algo; con "reducir movimiento" quedan en un fundido. Tiempos: 200 ms lo pequeño, 300 ms los paneles y unos
33 ms entre elementos ([Cognite Aura](https://docs.cognite.com/aura-design-system/foundations/motion),
[JM Family](https://webgency.github.io/design-system/foundations/motion)).

| Clase o pieza | Qué cuenta |
| --- | --- |
| `.ink-in` | El dibujo se traza al llegar; con `--ink-d` los pasos salen en orden |
| `.swap > *` | Se cambió de pestaña: entra lo nuevo |
| `animate.leave="row-out"` | La fila que se atendió o se quitó se va; no desaparece |
| `.grow-x` | La barra crece hasta su valor |
| `app-done-mark` | El visto se dibuja cuando algo queda hecho |
| `app-count-up` | La cifra sube hasta donde está |

## Varias empresas (2026-12-27)

Un cliente puede tener dos empresas con personal distinto (Garrent y Entre Arenas). Se manejan con una sola cuenta.

* **"Agregar empresa" vive en el selector** de arriba a la derecha, debajo de las que ya tiene. Lo ve quien administra la
  empresa, aunque tenga una sola; por eso a esa persona el selector le sale siempre.
* **Solo pide el nombre.** La zona horaria, la moneda y los módulos se toman de la empresa actual. El panel dice lo que
  importa saber antes: todo va aparte y lleva su propia suscripción.
* **Al crearla se entra de una vez**, sin volver a iniciar sesión.
* **En el teléfono** el selector queda en el logo de la empresa. Antes no salía y no había cómo cambiarse.

## Idiomas (2026-12-23)

El cliente pidió poder cambiar de idioma. El panel, la landing y el acceso están en español, inglés y francés.

* **La bandera con el idioma actual abre la lista**, cada uno en su propia lengua y con una marca en el que se usa.
  Con dos idiomas bastaba un botón que decía el otro; con tres hace falta elegir. Está en la cabecera de la landing
  y en el acceso; en el menú de la persona salen los otros dos, y en Mi perfil se escoge entre los tres.
* **Banderas** (2026-12-26, las pidió el usuario; antes había un globo). Son las de los tres países donde se vende:
  español = Guatemala, inglés = Estados Unidos, francés = Canadá. Van siempre junto al nombre del idioma, nunca solas.
  Se cambian en `LANGS` (`core/i18n/i18n.ts`) y se dibujan en `shared/atoms/flag`.
* **Lo que manda es la cuenta.** El idioma elegido se guarda en ella y vale en cualquier navegador, en los
  avisos y en los correos. Antes de entrar se guarda en el navegador y pasa a la cuenta al iniciar sesión.
* **Inglés sencillo y con las mismas reglas:** frases cortas, verbo en el botón. Escritura estadounidense,
  con reloj de 24 horas y el día antes del mes, como el resto del panel. Bono 14, Aguinaldo e IGSS no se traducen.
* **No se traduce lo que escribe la empresa**: nombres, notas, tareas y formatos quedan como los escribieron.
* **Francés de "vous"**, con palabras del oficio: logement, voyageur, ménage, caution, prestataire. No lo ha
  revisado una persona de lengua francesa.
* **El inglés suele ser más corto; el francés, más largo.** Las etiquetas de estado se cortan con "…" en vez de
  empujar la ficha. El menú de la landing aparece desde 1280 px, porque en francés no cabía a 1024.
* **El plano de Parqueos en el teléfono** parte cada fila en dos o tres plazas por línea (2026-12-27), así la placa se lee
  entera en los tres idiomas. Antes se deslizaba de lado y la última plaza quedaba cortada.

## Landing: las cuatro horas (2026-12-26)

El usuario trajo cuatro referencias (cabecera, portada, precios y testimonios), pidió precios muy por debajo de
la competencia y fotos de varios países, porque se quiere vender en Estados Unidos y Canadá. Aprobó casi todo
("me gusta todo menos esto") y después pidió más: "lúcete más, sé que puede quedar mucho mejor", todos los botones
principales naranjas como "Nueva reserva" y banderas en los idiomas. Esta es la versión que salió de ahí.

* **Cuenta una historia, no una lista de funciones** (`four-hours`). Entre la salida de las 11:00 y la llegada de
  las 15:00 pasan cuatro horas; ahí está todo el producto. Son cinco pantallas reales de la app, cada una con su
  hora, su persona y su lugar. En escritorio el teléfono se queda fijo y cambia; en móvil cada hora trae el suyo.
* **La greca es el hilo** (`key-line.ts`). Una sola línea en ángulos rectos, como el símbolo: baja con la lectura,
  da una vuelta en cada hora y termina dibujando la casa. Vuelve una vez, a todo el ancho, en "Por qué ARGOS"
  (`greca`). Es la idea que se tiene que recordar; lo demás va callado. Reemplaza a las curvas de nivel, que eran
  textura sin decir nada.
* **Todo pasa el mismo sábado.** Las pantallas de la app, las del panel y los textos cuentan el 26 de diciembre en
  Casa del Arco (ANT-02). Si se vuelve a tomar una captura, hay que revisar que las demás sigan cuadrando
  (`data/day.ts`, `data/shots.ts`; cómo se toman: `.claude/skills/argos-redesign/scripts/landing/README.md`).
* **Portada** (`landing-hero`): paisaje de borde a borde que rota entre Canadá, Guatemala y Estados Unidos, el
  mensaje sobre el cielo y el producto encima: el calendario del panel y el teléfono, que cuelga hacia la sección
  que sigue. Al cambiar la foto, un marco naranja con la bandera pasa a la casa de ese lugar en el calendario. La
  primera portada, con bloque teal y curva, se rechazó: a 2504 px era una caja flotando.
* **El panel se recorre** (`panel-tour`): cinco pantallas que se cambian con pestañas. En el teléfono la captura se
  acerca en vez de encogerse.
* **Lugares** (`places-strips`): siete franjas de borde a borde; la que se señala se abre. Ahí van los tres idiomas
  con su bandera. No dice que haya clientes en esos países.
* **Precios** (`pricing`, `data/plans.ts`): se elige cuántas propiedades se administran y el plan que alcanza pasa
  al frente, con lo que sale cada una. Están publicados desde el 2026-12-26; la comparación está en [PRECIOS.md](PRECIOS.md).
  No se anuncian las cerraduras, porque su proveedor es simulado, y la nómina dice "para Guatemala".
* **Empresas** (`brand-preview`): al elegir una, el bloque entero y la ventana toman sus colores. La ventana está
  hecha con las piezas del panel y la clase `.brand-scope`, no es una captura. Las tres empresas son inventadas:
  Garrent es cliente de verdad y no puede salir con datos de mentira.
* **Seguridad** (`logbook`): líneas como las de la Bitácora, con sus mismas frases (`auditPhrase`), y al lado qué
  protege cada una. Reemplaza a las tarjetas de funciones.
* **Preguntas** (`faq`): lo que alguien necesita saber antes de crear la cuenta, incluso lo que no conviene: la app
  está solo en español y ARGOS no publica anuncios en Airbnb.
* **Crece con la pantalla** (`landing.css`: `.land-wrap`, `.land-h2`, `.land-text`…). La pantalla del usuario mide
  2504 px: el ancho llega a 1760 px y el texto sube con él.
* **Un solo botón principal**, el naranja de `app-button`. Los enlaces que llevan a otra página usan `.cta`
  (`styles.css`), que es idéntico.
* **Crear cuenta en vez de solicitar demo**, con 15 días de prueba sin tarjeta. El registro (`/registro`) usa el
  marco del acceso. El código por correo evita empresas creadas con correos ajenos. La demo quedó en el pie.
* **Sin testimonios ni cifras de clientes**: todavía no hay y no se inventan.

## Botón de sugerencias (2026-12-27)

El primer cliente prueba ARGOS mientras trabaja. Si reportar cuesta, no reporta; si el reporte llega sin contexto, no se puede
arreglar. Por eso la persona solo escribe un título y qué pasó.

* **Abajo a la izquierda.** A la derecha están el "Guardar" de los paneles y los avisos. En el teléfono es solo el dibujo, y sube
  cuando hay un panel o un aviso abierto.
* **Encima de todo**, también de paneles y diálogos: lo que falla suele pasar ahí. Abrirlo no cierra lo que la persona estaba
  haciendo, y cerrarlo no borra lo escrito.
* **La captura se ve antes de mandarla** y se puede quitar. Abajo dice qué más se manda.
* **Se copia al apoyar el dedo, no al soltarlo**: con el clic se cierran los menús y ya no saldrían.
* **Bandeja de dos columnas** en la consola; en el teléfono, la lista o la sugerencia. Lo que falló va en rojo con la causa
  que dio el servidor debajo, para no tener que buscarla en los registros.

## Pendiente de decidir

* **Tipografía de la app:** la web ya usa Plus Jakarta Sans; la app sigue en EB Garamond +
  Verdana. Alinearla es decisión de Persona B.
* **Fotos propias** para la landing y el login (ver "Fotografía").
* **Mapa con teselas reales**: si se quiere calle por calle, Google Maps (permitido por el proyecto)
  con estilo apagado y los mismos marcadores; requiere clave y facturación de Google.
* **Menú a tinta** (2026-12-06): aplicado porque lo pidió el cliente; falta ver si gusta en la siguiente demo.
* **Permisos de trabajo:** se interpretó como permiso para ausentarse (día completo u horas). Si el cliente
  se refería a permisos de trabajo de riesgo (altura, eléctrico), es otra pantalla.
* **Paleta crema y terracota** (2026-12-07): `frontend-design` la marca como señal de diseño
  genérico. Cambiarla es decisión del usuario; ver "Rediseño de experiencia".
* **Modo oscuro** fuera de esta versión (ux-ui.md §2.2); los tokens ya son semánticos.
