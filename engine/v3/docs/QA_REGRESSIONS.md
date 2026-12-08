# QA de Dot → pruebas de regresión

Fuente: `QA.md` del dossier v1.0 verificado con hashes; observaciones sobre V2.3 y los límites de su medición. Una prueba matemática no valida por sí sola la experiencia de juego.

| Defecto o avance QA | Regresión automatizada V3 | Estado |
|---|---|---|
| Foco cae en BODY tras inspección | `QA focus regression: five keyboard inspections keep focus on chosen object` y restauración de foco tras recarga en `interface.test.js`. | DOM simulado aprobado; repetir con teclado físico y lector de pantalla. |
| Distractor adicional aceptado en cierre | `discovery alone cannot demonstrate`, `C01 normal requires false lead…`, `pilot casual normal expert…`; selección exacta por afirmación. | Aprobado por reglas; juego a ciegas pendiente. |
| Biometría con nombre visible demasiado temprano | Separar V7 en `audit` y `badge`; test de contenido sin autor en registro aislado, comparación `vera-identidad`. | Corrección implementada; comprobar dificultad percibida con jugadores. |
| Dificultades solo por número de pruebas | `difficulty requires different reasoning…`: normal explica recibo ambiguo, experto descarta acceso anterior; piloto compara coartadas y límites de cámara. | Reglas verificadas; legibilidad y disfrute pendientes. |
| Sello trivial por número de lados | Prueba de dependencia `puzzle requires manual…`; el contenido piloto conserva el mecanismo antiguo. | Defecto creativo abierto MT-302, sin prueba humana ni afirmación de corrección. |
| Regresar, pausar, recargar, cuaderno | `catalog switches cases…`, `checkpoint restores…`, `browser back restores selected object…`, `QA focus…`; `browser.mjs` cubre recarga y ancho 320 cuando exista Chromium. | DOM simulado aprobado; navegador real pendiente. |
| Sin pruebas móviles, contraste y duración | `mobile CSS defines targets…` verifica solo reglas estáticas; E2E real escrito pero no ejecutado. | Abierto MT-301 y MT-310. |

Los 13 chequeos VM de Dot se refieren a V2.3; sus resultados no se incorporan como resultados V3. El código de V3 tiene pruebas propias con alcance identificado.
