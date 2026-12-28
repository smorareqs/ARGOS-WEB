# Reglas visuales de ARGOS: lo aprobado y lo rechazado

Lo que Persona A (quien lleva WEB) ya decidió en tres rondas de revisión. Son decisiones
tomadas: no se vuelven a proponer alternativas salvo que lo pida.

## Historial

| Ronda | Rechazado | Aprobado / hecho |
| --- | --- | --- |
| 1 (20-11-2026) | Degradados oscuros con brillo, decoración SVG abstracta, el motivo de "los 100 ojos" de Argos Panoptes ("turbio"), botones en píldora. Preguntó si de verdad se habían estudiado referencias. | Investigación real de sitios; logo de la casa con greca; botones de 8 px; fotos reales. |
| 2 (21-11-2026) | EB Garamond + Verdana, fondos blancos planos ("demasiado blanco"), íconos de línea genéricos ("demasiado AI"), avatares con iniciales. | **Login aprobado por completo** (formulario a la izquierda, fotos reales que rotan a la derecha). Landing con Plus Jakarta, fondos crema/blanco/teal con curvas de nivel, foto en arco, ilustraciones propias. |
| 3 (21-11-2026) | Íconos de stock dentro de tarjetas, letras (G/C/L) como marca de empresa, cabecera crema sobre crema "que casi no se mira". | Plus Jakarta en toda la web; DiceBear Notionists para personas; logos de empresa (`app-tenant-mark`); ilustraciones también en tarjetas; cabecera blanca con filete. "Ahora sí me gusta." |
| 4 (22-11-2026) | Sidebar fijo que se come ancho de pantalla. | Navegación como panel flotante que sale del botón de menú de la topbar; el contenido usa siempre el 100 % del ancho. |
| 9 (07-12-2026) | Inicio de la primera vuelta del rediseño: "demasiado texto", "no se ve tan suave" y los íconos "demasiado AI slop" (los `app-dim-icon` 3D con brillo, seis tarjetas iguales con borde, código y estado en cada ficha, notas bajo cada número). | Segunda vuelta: cifras sueltas con dibujos a tinta, postales de edificio con unidades teñidas, filas suaves, actividad con caras y equipo como fila de caras. Luego dijo "le falta jerarquía a la información" (todas las secciones pesaban igual). Tercera vuelta: tres niveles, con el resumen del día y Pendiente arriba, las propiedades después y una columna lateral más chica para el contexto. Falta su veredicto. |
| 10 (22-12-2026) | Configuración: "no me gusta" (formularios siempre abiertos en tarjetas iguales y matriz de permisos). También los precios de ejemplo de los planes: "no hemos definido nada de eso". | La pestaña de suscripción "está bien": se quedó igual, con el precio en "—". Configuración se rehízo: datos que se leen y se editan por fila, un bloque que manda por pestaña y roles en frases. Falta su veredicto. |
| 11 (26-12-2026) | La portada de la landing con bloque teal, curva y tarjeta ("esta sección no me gusta nada"); en su pantalla de 2504 px se veía como una caja flotando. "Solicitar demo" como botón principal. | "Me gusta todo menos esto": cabecera flotante, fotos de Estados Unidos, Canadá y Guatemala, tarjeta central invertida en precios y tarjetas por persona. Portada nueva: titular al centro, un botón y la captura de Reservas sobre foto de borde a borde. "Crear cuenta" con 15 días de prueba. |
| 12 (26-12-2026) | Nada en concreto: "lúcete más en la landing, sé que puede quedar mucho mejor". | Todos los botones principales en el naranja de "Nueva reserva". Banderas en los idiomas. Landing rehecha como una historia (las cuatro horas entre una salida y la siguiente llegada), con pantallas reales de la app y la greca del símbolo como línea de tiempo. Falta su veredicto. |
| 13 (27-12-2026) | Configuración: "muy monótono y blanco y aburrido". Luego, la vuelta en bento con pasteles y dibujos grandes: "me gusta, pero no está profesional". | Quiere "algo como la landing, así de profesional, pero no tan blanco ni sin vida". Rehecha con foto real bajo velo del color de la empresa, títulos grandes, filetes y un bloque oscuro que cierra. **"Sí me gusta el rediseño"**; solo pidió íconos en las pestañas, que eran puro texto. Después, Roles y permisos: "súper triste, son solo casillas, no hay elementos visuales". Rehecho como tablero dibujado. **"El rediseño me gustó"**, pero preguntó "¿dónde se editan las cosas?": pidió que la opere cualquiera, según sus permisos, sin depender del equipo de ARGOS. Sin modo de edición desde ese día; falta su veredicto de esa vuelta. |
| 14 (27-12-2026) | Roles y permisos publicado: "¿dónde se editan las cosas?". | "El rediseño me gustó, pero debe ser anti bobos: cualquier persona debe poder operarla sin depender de nosotros". Pidió lo mismo en **toda la web**, con las mejoras visuales ya vistas y más animación "para que se mire premium". Hecho en `docs/DISENO.md`, "Todo el panel, sin ayuda de nadie". Falta su veredicto. |
| 8 (04-12-2026, demo con el cliente) | La barra de secciones con íconos bajo la topbar (ronda 6): "no quiero los íconos arriba, para eso es el sidebar". El cliente y Persona A coincidieron. | Íconos del menú dibujados a tinta (`app-ink-icon`), con trazo de pluma y mancha de color corrida. La activa lleva un trazo de marcador. Hecho el 2026-12-06; falta verlo con el cliente. |

Las rondas 5 a 7 (íconos con volumen, mapa 3D, listas visuales) quedaron como propuestas sin veredicto
explícito; están en `docs/DISENO.md`.

## Reglas que salen de ahí

1. **Nada de ojos** en ARGOS, en ninguna forma (logo, ilustraciones, fondos, avatares de "anillo").
2. **Nunca iniciales** para personas ni empresas. Personas → `app-avatar` (foto o Notionists).
   Empresas → `app-tenant-mark` (logo o marca generada).
3. **Íconos de línea solo en controles** (botones, campos, metadatos pequeños como reloj o
   ubicación). El menú usa `app-ink-icon`. Donde un ícono "representa" algo en una tarjeta destacada
   (tipo de tarea, concepto, estado grande) va un dibujo a tinta (`app-ink-tool`) o una
   foto. Si falta el dibujo, se hace uno nuevo en el mismo estilo.
4. **Contraste suficiente en la estructura**: barras, cabeceras y bordes deben separarse del
   fondo. Crema sobre crema o gris claro sobre blanco "no se mira". Cabeceras blancas con filete
   `0 1px 0 rgba(0,56,65,.1)`; enlaces de navegación en teal oscuro a 14 px.
5. **El fondo nunca es blanco plano en páginas grandes**: en la landing, fotos y bloques de color a todo
   el ancho (teal, el color de la empresa, terracota) entre las secciones blancas. En el panel el fondo es
   `--color-background` y las tarjetas blancas.
6. **Botones casi rectos**: 8 px (`--radius-field`); tarjetas 12 px; fotos 14 px. Nada de píldoras
   salvo chips/filtros pequeños y avatares. El principal siempre es el naranja de "Nueva reserva"
   (`app-button` o, si es un enlace, `.cta`), también en la landing (ronda 12).
7. **Una sola sans** (Plus Jakarta Sans) para títulos y texto. EB Garamond solo en el wordmark.
8. **Fotos reales** de propiedades, Antigua y Atitlán, y personas trabajando; nunca ilustraciones
   genéricas de "personas felices".
9. **El producto real a la vista**: en marketing se muestran piezas reales de la interfaz, no
   maquetas inventadas.
10. **Animación con propósito**: cada animación cuenta algo del producto (checklist que se
    completa, cambio de empresa, barrido de alertas). Siempre con alternativa para "reducir
    movimiento".
11. **La navegación flota y es una sola**: el menú sale de la topbar y no ocupa columna. No hay
    nada fijo a los lados del contenido ni barras de íconos de secciones arriba.
12. **Todo lo público se revisa también a 2504 px**, el ancho de la pantalla del usuario. El contenido y el texto
    crecen con la pantalla (`.land-*`); una caja de 1400 px ahí se ve flotando (ronda 11).
13. **Los idiomas llevan bandera** junto al nombre: Guatemala, Estados Unidos y Canadá (`app-flag`).
14. **Garrent es cliente de verdad**: no sale en la landing con datos de ejemplo. Para mostrar varias empresas están
    las inventadas de `features/landing/data/companies.ts`.
15. **El panel también puede llevar foto y color**, con el lenguaje de la landing (ronda 13): un bloque con foto por
    pantalla (`app-lead-panel`), un solo color profundo y filetes. No se le da vida con un color pastel por tarjeta
    ni con dibujos gigantes: se lee infantil.
16. **Cualquiera la opera solo** (ronda 14): controles a la vista, sin modo de edición; formularios llenos con lo más
    usado; deshacer en vez de advertir; decir por qué algo no se puede y qué hacer. "Escríbenos" no es salida para algo
    que la empresa puede decidir.
17. **Una pantalla vacía enseña a empezar**: qué se gana, un solo botón y qué pasa después. Nunca una fila de ceros.
18. **Se habla como la gente**: nombres antes que códigos, y nada de custodia, discrepancia, iCal, SKU, bloque o reconocer.

## Lo que se lee "hecho con IA" (evitar)

* Degradados oscuros con brillo, glassmorphism sobre fondos oscuros, blobs de color.
* Grillas tipo bento, estadísticas inventadas ("+300 % de eficiencia"), etiquetas en píldora sobre
  cada título.
* Íconos de línea de librería dentro de cuadritos de color pastel como único elemento visual.
* Iniciales en círculos de color.
* Fondos de figuras abstractas sin significado.
* Todo con el mismo peso visual; sin jerarquía; demasiado blanco.
* Íconos 3D con brillo tipo emoji para representar cifras (ronda 9). Usa la tinta del menú.
* Una tarjeta blanca con borde idéntica por cada sección; una nota de texto bajo cada número;
  la misma etiqueta ("Muestra") repetida en cada bloque.
* Ajustes como formulario siempre abierto, campos deshabilitados para mostrar datos y matrices de casillas
  (ronda 10). Se lee como texto y se edita por fila.
* Listas de casillas con su texto para elegir cosas que tienen forma propia (ronda 13). Cada opción lleva su dibujo
  (`app-pick-tile`).
* Pantallas que se ven bien pero no dicen cómo se cambian (ronda 13). Lo que se puede cambiar lleva su control a la vista
  (interruptor, botón con nombre), sin un modo de edición escondido ni un botón lejos. Lo que no se puede dice por qué y qué
  hacer. Se guarda con una barra que dice en palabras qué cambió, y se puede deshacer. "Escríbenos" no es una salida para
  algo que la empresa puede decidir sola.
* Datos inventados que parecen decididos, como precios. Lo que no está definido se muestra "—".
* Todas las secciones con el mismo título y el mismo peso (ronda 9). Cada pantalla tiene una cifra
  o bloque que manda, lo accionable va arriba y el contexto se achica (título menor, sin tarjeta).

## Referencias medidas (estilo computado, 2026-11)

| Sitio | Tipografía | Botones | Fondo |
| --- | --- | --- | --- |
| Apple | SF Pro | píldora (marca propia) | bloques gris claro y negro |
| Airbnb | Airbnb Cereal | 8 px | blanco, fotos protagonistas, cabecera blanca con filete |
| Samsung | SamsungOne | píldora | blanco y negro |
| Guesty | Figtree | — | crema y bandas de color |
| Breezeway | Lexend Deca | 12 px | gris lavanda con curvas |
| Hostaway | Montserrat | 5 px | blanco |
| Linear | Inter | 6–8 px | oscuro (producto) |

Para el **panel** conviene mirar productos de operación con interfaz densa y clara: Airbnb (hoy,
calendario y mensajes del anfitrión), Guesty, Breezeway y Hostaway (tareas y propiedades),
Linear (listas, tablas, atajos), Notion (avatares, vacíos), Stripe (tablas y métricas), Slack
(selector de espacio de trabajo). Sus apps requieren cuenta: se estudian por sus páginas de
producto, centros de ayuda y capturas públicas. No se descargan ni se copian.
