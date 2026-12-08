# Arquitectura V3.1 · contrato de modalidades

Estado: implementación experimental en `dev/engine-v3.1`. Conserva los casos V3.0.1 y las rutas publicadas. Los archivos JSON son datos no ejecutables. `schemaVersion: 1` versiona el contrato; `contentVersion` aísla checkpoints de cada aventura.

| Subsistema | Responsabilidad | Estado V3.1 |
|---|---|---|
| Hub | Catálogo por categoría, selección, partidas independientes; futura rotación por calendario o restaurante | Catálogo y partidas implementados; rotación pendiente |
| Núcleo | Validación de referencias, sesión local, navegación, foco, historial, componentes de interfaz | Implementado y reutilizado por C01/C07/A06 |
| Mystery Engine | Fuentes, conversaciones, comparaciones interpretadas, demostración con rutas exactas y final | C01 y C07 implementados |
| Escape Engine | Tablero espacial, piezas, restricciones ortogonales, inventario, estados, combinaciones, metas | A06 implementado en un escenario de tres por cuatro; expansión de habitaciones pendiente |
| Classic Engine | Contrato de generador con semilla, tablero, entrada, verificación y serialización | Interfaz definida; no implementado |
| Social Engine | Contrato para turnos locales, consentimiento y estado compartido | Interfaz definida; no implementado |

## Contrato común

`Adventure`: `{schemaVersion, id, contentVersion, type, title, scenes, characters, evidence, mechanics, modes, conclusion}`. `type` selecciona un adaptador de reglas; el contenido aporta las restricciones, soluciones, recursos y texto. La sesión guarda `adventureId`, `contentVersion`, `mode`, `page`, `history`, `viewSnapshots`, `focusKey`, `scrollByPage` y el estado propio de la modalidad. La publicación de un nuevo JSON requiere registro en `catalog.json`, validación y pruebas de recorrido.

`Escape` agrega `cells`, `pieces`, `variants`, `goals`; cada pieza admite `allowedRows`, `allowedCols` y `edges`. `legalMoves` verifica distancia Manhattan uno, celda libre y restricciones de la pieza. `objects` define estados y transiciones; `recipes` une dos objetos en un resultado; `modes.requiredObjects` puede exigirlo. A06 utiliza estas reglas sin IDs de solución en el código del motor. El validador recorre el espacio finito para cada dificultad, además de comprobar referencias y ciclos de mecanismos.

`Mystery` agrega `comparisons`, `claims`, `proofRoutes`, `resolution.prompts`. La comparación requiere ambas fuentes descubiertas; la afirmación requiere la interpretación adecuada y un conjunto exacto, sin pruebas sobrantes. C07 admite dos rutas equivalentes para alcance y servicio. Las casillas de reconstrucción son `mechanics.type = assembly`, con solución declarativa. El cierre no atribuye un autor que las pruebas no demuestran.

## Integración posterior

Un clásico recibe `{id, category:'classic', seed, generatorVersion, parameters, verifierVersion}` y devuelve `{board, input, completion}`. Una sopa de letras generativa debe usar PRNG determinista con semilla/versiones, ubicar palabras, rellenar letras, validar selección táctil de celdas adyacentes y serializar tablero y trazos. Debe mostrar palabras encontradas para no exigir memoria. No añade escenas ni afirmaciones al motor narrativo.

Un social recibe `{id, category:'social', players, turnPolicy, privacyPolicy, prompts}`; el adaptador expone `start`, `apply(action)`, `serialize`, `restore`, `isComplete`. Para dos personas en un teléfono, los turnos pasan por una pantalla privada de entrega. La sincronización entre dispositivos futura necesitará transporte optativo y una política de datos separada; no es requisito de V3.1.

## Límites

El guardado es local al navegador y dispositivo; borrar los datos del sitio lo elimina. No hay backend ni dependencia en ejecución de pago. El QR permanente debe seguir apuntando al Hub publicado solo tras aprobación, con rotación futura de catálogo y URLs experimentales separadas. El arte del diorama incluido es una referencia experimental Dot, no una aprobación artística final.
