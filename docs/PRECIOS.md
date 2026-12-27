# Precios de ARGOS: propuesta del 2026-12-26

Propuesta para aprobar. Está en la landing (`features/landing/data/plans.ts`), sin publicar. En la API los
planes siguen sin precio.

## Precio base

| Plan | Al mes | Al año (10 meses) | Límite | Por propiedad, usando el límite |
| --- | --- | --- | --- | --- |
| Inicio | 19 USD | 190 USD | 8 propiedades, 10 personas | 2.38 USD |
| Operación | 49 USD | 490 USD | 25 propiedades, 30 personas | 1.96 USD |
| Completo | 99 USD | 990 USD | Sin límite | 1.98 USD con 50; 0.99 USD con 100 |

Se cobra por empresa, no por propiedad. Es fácil de explicar y es como ya está hecho `shared.plans`.

## Con quién se compara

Precio al mes, sin impuestos. Consultado el 2026-12-26. "Calculado" es precio por propiedad × cantidad.

| Producto | Qué es | Precio publicado | 8 propiedades | 25 propiedades |
| --- | --- | --- | --- | --- |
| **ARGOS** | Operación | Por empresa | **19 USD** | **49 USD** |
| [Breezeway](https://www.breezeway.io/pricing) | Operación, el más parecido | Desde 19.99 USD por propiedad | Unos 160 USD (calculado) | Unos 500 USD (calculado) |
| [Properly](https://www.getproperly.com/pricing) | Limpieza e inspección | De 12.99 a 5 USD por propiedad, según volumen | De 40 a 104 USD (calculado) | De 125 a 325 USD (calculado) |
| [Turno](https://www.capterra.com/p/166734/Turno/pricing/) | Limpieza | Unos 8 a 10 USD por propiedad (Capterra) | De 64 a 80 USD (calculado) | De 200 a 250 USD (calculado) |
| [ResortCleaning](https://www.capterra.co.uk/software/1030818/resortcleaning) | Limpieza | 5 USD por propiedad (Capterra) | 40 USD (calculado) | 125 USD (calculado) |
| [Hostex](https://hostex.io/pricing) | Reservas y tareas | De 3.80 a 7 USD por propiedad (Pro) | De 30 a 56 USD (calculado) | De 95 a 175 USD (calculado) |
| [OwnerRez](https://www.ownerrez.com/pricing) | Reservas | Por cuenta, según propiedades | 112 USD | 226 USD |
| [iGMS](https://www.igms.com/pricing/) | Reservas y limpieza | 25.23 USD por propiedad con 10 | — | — |

Guesty Pro, Hostaway y Operto solo cotizan. Hospitable no mostró sus precios al consultarlo.

**Cuidado al leerla**

* Breezeway publica ese precio para menos de 5 propiedades y da descuento por volumen: su precio real con 8 o
  25 será menor.
* Turno y ResortCleaning bloquean la consulta automática; sus cifras vienen de Capterra y hay que confirmarlas.
* Hostex y OwnerRez conectan canales de venta (Airbnb, Booking); ARGOS solo importa calendarios. No son
  productos equivalentes.

## Por qué estos números

* **Frente al más barato** de la tabla (el mínimo de Hostex), Inicio cuesta 37 % menos y Operación 48 % menos.
  Frente a ResortCleaning, 52 % y 61 % menos.
* **Con 1 a 3 propiedades no somos los más baratos:** Breezeway regala la primera y Hostex cobra unos 5 USD por
  cada una. Los planes están pensados para empresas con equipo.
* **Costo:** la infraestructura actual ronda 11.50 USD al mes en total. No incluye soporte, ventas ni comisión de
  la pasarela de pago, que en Inicio pesan más.
* **Riesgo:** es más fácil bajar un precio que subirlo. Si preocupa el soporte, la alternativa es 29, 69 y 149 USD:
  sigue por debajo de todo lo de la tabla, pero apenas por debajo del mínimo de Hostex en Inicio.

## Prueba de 15 días

Pedida por el usuario el 2026-12-26. Sin tarjeta, con el plan que se elija (Operación si no se elige). Mientras el
plan no tenga precio en la API, al terminar la prueba la empresa **sigue activa sin pagar**.

## Antes de publicarlos

1. Aprobar los tres precios y el descuento anual.
2. Contratar una pasarela de pago: la actual es simulada y aprueba todo.
3. Ponerlos en Administración ARGOS → Planes **con moneda USD** (por defecto es GTQ). Desde ese momento se
   emiten facturas al terminar cada prueba, también a Garrent.
4. Publicar términos y aviso de privacidad: el registro ya recibe datos de cualquiera.
5. Para vender en Estados Unidos y Canadá faltan: husos horarios de allá y dólar canadiense en Configuración,
   impuestos por estado o provincia, y revisión legal de privacidad. La nómina solo sirve para Guatemala.
