# Capturas de la landing

La landing muestra pantallas reales con un mismo día de ejemplo: el sábado 26 de diciembre en Casa del Arco
(ANT-02), de la salida de las 11:00 a la llegada de las 15:00. Vuelve a tomarlas cuando cambie el diseño del panel
o de la app. Horas, nombres y datos tienen que seguir cuadrando con `features/landing/data/day.ts`.

Todo va a una carpeta temporal; al repo solo pasan los WebP de `public/images/producto`.

## Panel (`panel.cjs`)

Abre el panel de verdad, entra con la cuenta de demostración y cambia lo que responde la API por los datos del
relato, en los tres idiomas. Necesita el ARGOS de pruebas encendido (`npm run e2e:up`, http://localhost:4300) y la
contraseña de la semilla en `PW` (nunca la escribas en un archivo). Desde `WEB/`:

```bash
export NODE_PATH=$PWD/node_modules MSYS_NO_PATHCONV=1
S=.claude/skills/argos-redesign/scripts/landing
SCALE=2 node --experimental-strip-types --no-warnings $S/panel.cjs <temp> es,en,fr \
  inicio=hoy "itinerario?vista=hoy=limpiezas" itinerario=semana mantenimiento=mantenimiento "reservas?ver=<id>=reserva"
# el calendario de la portada: solo cinco propiedades, una por lugar
SOLO=ANT-02,BNF-03,MIA-4B,SAN-01,TRE-07 SCALE=2 node --experimental-strip-types --no-warnings $S/panel.cjs <temp> es,en,fr reservas=reservas
```

* `<id>`: cualquier reserva de Costa Limpia; la ficha se llena con los datos de Lucía Morales.
* El calendario usa las propiedades y reservas de la base. Para que se vea lleno, crea antes en Costa Limpia ANT-02,
  MIA-4B, SAN-01, TRE-07 y BNF-03, con reservas de los tres canales entre el 23 de diciembre y el 16 de enero.
* WebP con calidad 80: 2400×1500 las cinco pantallas. El calendario se recorta a 2880×1262 y queda en 2400×1052;
  si cambia el alto de sus filas, ajusta `.mark` en `landing-hero.component.css`.
* Nombres: `hoy.webp`, `hoy-en.webp`, `hoy-fr.webp`, y así las seis.

## App (`app_copia.py`, `app.patch`, `app_shots_test.dart`)

No se toca el repo APP. `app_copia.py` hace una copia temporal, le pone un reloj fijo y cambia los datos simulados;
una prueba de Flutter dibuja cada pantalla a 390×844 y 3x.

```bash
python $S/app_copia.py <temp>/app <temp>/fotos
cd <temp>/app && SHOTS=detalle,limpieza,incidencia,cierre,huesped FOTOS=<temp>/fotos SALIDA=<temp>/salida \
  flutter test --no-pub -j 1 test/app_shots_test.dart
```

* En `<temp>/fotos` van `cama.jpg`, `sala.jpg` y `aire.jpg` (recortes de `PHOTOS.brightRoom` y `PHOTOS.lakeRoom`).
* WebP de 840×1818 con calidad 80: `app-detalle.webp`, `app-limpieza.webp`, `app-incidencia.webp`,
  `app-cierre.webp`, `app-huesped.webp`. La barra de estado no viene en la imagen: la dibuja `app-phone`.
* Si `app.patch` no entra porque la app cambió, corrige a mano esos cinco archivos de datos en la copia y vuelve a
  generar el parche. El último cambio (`section_header.dart`) arregla títulos que la app corta: quítalo cuando
  Persona B lo corrija.
