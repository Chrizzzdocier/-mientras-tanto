# Mapa de recursos V3.2

| ID de escena de Work | Escena original Dot | Evidencias dibujadas | Archivo |
|---|---|---|---|
| `mesa` | `terraza` | `shared_crop → viral_crop` | `assets/c07/c07-terraza.svg` |
| `archivo` | `archivo` | `archive_manifest`, `original_crop` | `assets/c07/c07-archivo.svg` |
| `imprenta` | `taller` | `layout_proof`, `dispatch_ledger` | `assets/c07/c07-taller.svg` |
| `comedor` | escena canónica conservada | `comedor_ticket` independiente | SVG de tema existente |

`content/C07.json` declara `art.stateEvidence` y una ruta SVG por combinación de estados. Los botones HTML guardan evidencias y los SVG solo muestran `reposo/inspeccion`; no calculan reglas. Los centros de hitbox se derivaron de rectángulos 360×640 del manifiesto Dot. Los pin HTML conservan mínimo táctil de 44 px y nombre accesible. No hay cambio de IDs de catálogo o de mecánicas.

Los retratos `assets/characters/{ari,juli,yunes,santi}` combinan posterior, torso, rostro y expresión a partir del contrato Dot V1.2. Las expresiones de diálogo describen reacción, no fiabilidad. A06 incorpora `assets/a06/sala.svg` y cinco fichas SVG sobre su tablero controlado por el motor. ER05 utiliza tres SVG propios en `assets/er05/`; se diseñaron con formas y texto como alternativa a la tinta. Todo el arte de terceros del dossier es material original aportado al proyecto; no se copiaron recursos de competidores.
