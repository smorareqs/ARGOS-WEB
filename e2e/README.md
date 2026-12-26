# Pruebas de punta a punta

Playwright con el patrón **Screenplay**: una persona (*Actor*) con un navegador hace tareas en ARGOS
y comprueba lo que ve. Corren contra un ARGOS completo y desechable, no contra el de desarrollo ni
el de producción: la web compilada para producción, la API real en Go, PostgreSQL, el worker y S3,
con la semilla de demostración.

## Correrlas

Con Docker Desktop encendido y `BACKEND` al lado de `WEB`:

```bash
npm install && npx playwright install chromium   # solo la primera vez

npm run e2e:up        # construye y enciende el ARGOS de pruebas (http://localhost:4300)
npm run e2e           # todas las pruebas
npm run e2e:down      # apaga y borra todo
```

Después de cambiar código de la web o de la API, `npm run e2e:up` otra vez: solo reconstruye lo que
cambió. Para volver a empezar con datos limpios sin reconstruir, `npm run e2e:reset` (segundos).

| Para | Comando |
| --- | --- |
| Un módulo | `npm run e2e -- --project=reservas` |
| Una prueba por su nombre | `npm run e2e -- -g "elige a cuál entrar"` |
| Verlas correr, paso a paso | `npm run e2e:ui` |
| Abrir el último reporte | `npm run e2e:report` |
| Más o menos a la vez (4 por defecto) | `E2E_WORKERS=2 npm run e2e` |
| Revisar los tipos | `npm run e2e:types` |

Las pruebas que crean su propia empresa la dejan en la base: tras varias corridas, `npm run e2e:reset` la
deja como nueva y más rápida.

Si una falla, el reporte trae los pasos con el nombre de cada persona, la captura y la traza.

## Cómo está organizado

```
e2e/
├── modules/<módulo>/       # un proyecto de Playwright por carpeta
│   ├── ui.ts               # qué hay en pantalla (Target)
│   ├── tasks.ts            # qué hace la persona, en palabras del negocio
│   ├── questions.ts        # qué puede averiguar (si hace falta)
│   ├── data.ts             # lo que se prepara por la API (si hace falta)
│   └── *.spec.ts           # las pruebas
├── screenplay/             # el patrón: Actor, Task, Interaction, Question, Target, Ensure
├── support/                # el elenco (Cast), el escenario (stage), piezas del design system
└── stack/                  # el ARGOS desechable (Docker)
```

```ts
test('la administradora agrega un proveedor', async ({ stage }) => {
  const ana = await stage.signedIn(Cast.ana);
  const name = unique('Proveedor');
  await ana.attemptsTo(
    AddVendor.named(name),
    Ensure.that(Toast, containsText('Proveedor agregado')),
    Ensure.that(Row(name), isVisible()),
  );
});
```

## Reglas

1. **La prueba se lee como una historia.** En el `.spec.ts` solo hay personas, tareas y
   comprobaciones; ni selectores, ni `page`, ni `expect` sueltos. Los selectores viven en `ui.ts`.
2. **Buscar como busca una persona:** por rol, etiqueta o texto (`support/design-system.ts`). Nada de
   clases de Tailwind ni posiciones. Si algo no se puede encontrar así, suele faltarle una etiqueta
   accesible: se arregla en la web.
3. **Cada prueba crea lo suyo** con `unique()` y no depende de otra ni de cuántas filas haya: corren
   en paralelo sobre los mismos datos. Lo previo se prepara por la API (`CallTheApi`), y lo que la
   prueba dice probar se hace por la pantalla.
4. **Lo que afecta a toda la empresa o a una cuenta va en una propia:** marca, roles, módulos,
   suscripción, contraseña, idioma o 2FA se prueban con `stage.newCompany()` y `stage.newMember()`,
   nunca sobre Garrent, Costa Limpia ni el elenco.
5. **Comprobar que quedó guardado,** no solo el aviso: recargar, volver a entrar o preguntarle a la API.
6. **Sin esperas fijas ni reintentos.** `Ensure` ya espera. Una prueba que falla a veces es un
   problema por resolver.
7. **Una prueba que encuentra un defecto se queda en rojo** hasta que se arregle; no se acomoda.
8. **Para comprobar que algo NO está, primero abrir donde estaría.** El menú empieza cerrado: buscar un
   enlace ausente sin abrirlo pasa siempre.
9. Toda prueba falla también si hubo una excepción de JavaScript, un error de Angular o una
   respuesta 5xx, aunque la pantalla se vea bien. Si es a propósito: `stage.expectsProblem(/…/)`.

Los identificadores van en inglés, y los nombres de las pruebas, las descripciones y los
comentarios, en español, como en el resto del repositorio. Las pruebas usan el panel en español.

## Un módulo nuevo

Crear `modules/<nombre>/` con su `ui.ts`, `tasks.ts` y un `*.spec.ts`: Playwright lo toma solo. El
mínimo por pantalla es que cargue, el recorrido principal guardando de verdad, una validación, y
que quien no tiene permiso no pueda.
