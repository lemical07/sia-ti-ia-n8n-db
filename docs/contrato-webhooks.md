# Contrato de Webhooks

**Estado:** versión 1.0, aprobado por dev3 (Lem) y dev1 (Dani) (integrado en `dev`, PR #1).

Reglas generales:
- Solo el backend Express llama a estos webhooks. El frontend nunca.
- Todos los webhooks reciben y devuelven JSON (`Content-Type: application/json`).
- URL base: variable de entorno `N8N_WEBHOOK_URL` (en n8n, la URL de producción termina en `/webhook/<ruta>`).
- n8n no accede a MySQL: el backend envía en cada request todos los datos que n8n necesita.
- Los campos del JSON van en inglés y en camelCase.

## Configuración compartida

| Elemento | Valor |
|---|---|
| Modelo de embeddings | `gemini-embedding-001`, `outputDimensionality: 3072` |
| Task type al indexar artículos | `RETRIEVAL_DOCUMENT` |
| Task type al consultar | `RETRIEVAL_QUERY` |
| Colección Qdrant | `sia_ti_documents` (3072 dimensiones, distancia coseno) |
| ID del punto en Qdrant | El `articleId` entero de MySQL |
| Payload del punto | `articleId`, `title`, `category`, `problem`, `symptoms`, `cause`, `solution`, `contentHash`, `indexedAt` |
| Hash del contenido | SHA-256 de `title + problem + symptoms + cause + solution` |

## 1. Indexar o retirar un artículo

`POST {N8N_WEBHOOK_URL}/index-article`

Lo llama el backend al crear, editar, activar, desactivar o verificar un artículo, y al reindexar.

### Request
```json
{
  "articleId": 12,
  "title": "Sin conexión a internet en Windows",
  "category": "Conectividad",
  "problem": "El equipo no navega",
  "symptoms": "Icono de red con advertencia",
  "cause": "Adaptador deshabilitado o DNS incorrecto",
  "solution": "1. Reiniciar el adaptador. 2. Renovar IP. 3. Configurar DNS.",
  "status": "active",
  "verified": true
}
```

| Campo | Tipo | Obligatorio | Regla |
|---|---|---|---|
| `articleId` | entero | Sí | Positivo |
| `title`, `problem`, `symptoms`, `cause`, `solution` | texto | Sí | No vacíos |
| `category` | texto | No | Se guarda como metadato |
| `status` | `"active"` o `"inactive"` | Sí | |
| `verified` | booleano | Sí | |

### Lógica en n8n
1. Si `status` es `inactive` o `verified` es `false` → eliminar el punto `articleId` de Qdrant → responder `removed`.
2. Si no, calcular `contentHash` y consultar el punto en Qdrant:
   - Existe con el mismo hash → responder `unchanged`.
   - No existe o el hash cambió → generar embedding, hacer `upsert` y responder `indexed`.
3. La operación es idempotente: repetir el mismo request da el mismo resultado.

### Response (200)
Para `indexed` y `unchanged`:
```json
{ "status": "indexed", "articleId": 12, "contentHash": "e3b0c442..." }
```
Para `removed` (no incluye `contentHash`):
```json
{ "status": "removed", "articleId": 12 }
```

| `status` | Significado |
|---|---|
| `indexed` | Se generó el embedding y se guardó (nuevo o actualizado) |
| `unchanged` | El contenido no cambió; no se llamó a Gemini |
| `removed` | El artículo no es elegible y se retiró de Qdrant (también si no estaba) |

## 2. Búsqueda semántica

`POST {N8N_WEBHOOK_URL}/semantic-search`

Devuelve solo las fuentes recuperadas, sin generar respuesta (RF04).

### Request
```json
{ "query": "No tengo internet en mi laptop", "topK": 5, "threshold": 0.75 }
```

| Campo | Tipo | Obligatorio | Regla |
|---|---|---|---|
| `query` | texto | Sí | No vacío ni solo espacios |
| `topK` | entero | Sí | De 3 a 5 |
| `threshold` | número | Sí | De 0 a 1 |

### Response (200)
```json
{
  "status": "ok",
  "results": [
    { "articleId": 12, "title": "Sin conexión a internet en Windows", "category": "Conectividad", "similarity": 0.86 }
  ]
}
```
- Los resultados vienen ordenados de mayor a menor similitud y solo incluyen los que alcanzan el umbral.
- Si ninguno lo alcanza: `{ "status": "no_results", "results": [] }`.

## 3. Asistencia RAG

`POST {N8N_WEBHOOK_URL}/rag-assist`

Recupera fuentes y genera la orientación técnica solo con ellas (RF05).

### Request
```json
{ "query": "No tengo internet en mi laptop", "topK": 5, "threshold": 0.75 }
```
Mismas reglas que la búsqueda semántica.

### Response (200) con fuentes
```json
{
  "status": "ok",
  "answer": "Resumen de la solución sugerida basada en las fuentes.",
  "steps": ["Reiniciar el adaptador de red", "Renovar la dirección IP", "Configurar el DNS"],
  "sources": [
    { "articleId": 12, "title": "Sin conexión a internet en Windows", "similarity": 0.86 }
  ]
}
```

### Response (200) sin fuentes relevantes
```json
{
  "status": "no_results",
  "answer": null,
  "steps": [],
  "sources": [],
  "message": "No se encontró información suficiente en la base de conocimiento."
}
```
En este caso n8n **no llama a Gemini para generar**: no se inventa nada.

### Reglas de la respuesta
- `answer` y `steps` deben apoyarse solo en los artículos recuperados.
- Cada elemento de `sources` debe corresponder a un artículo usado en el contexto.
- Después de recibir la respuesta, el backend valida en MySQL que cada `articleId` exista y esté activo y verificado. Si alguno no lo está, lo descarta; si no queda ninguna fuente válida, la consulta pasa a "Sin resultados".

## Errores

Formato único:
```json
{ "status": "error", "code": "EMBEDDING_FAILED", "message": "Descripción legible del problema" }
```

| HTTP | `code` | Causa | Estado de la consulta en el backend |
|---|---|---|---|
| 400 | `INVALID_REQUEST` | Falta un campo, está vacío o fuera de rango | El backend ya lo rechaza antes de llamar; n8n valida también |
| 502 | `EMBEDDING_FAILED` | Falla de Gemini al generar el embedding | Error |
| 502 | `GENERATION_FAILED` | Falla de Gemini al generar la respuesta | Error |
| 503 | `VECTOR_DB_UNAVAILABLE` | Qdrant no responde | Error |
| 500 | `INTERNAL_ERROR` | Error no previsto en el flujo | Error |
| (sin respuesta) | Timeout | n8n no responde a tiempo | Error |

## Mapeo de estados en el backend

| Resultado de n8n | Estado de `consulta_ia` |
|---|---|
| Llamada iniciada | Pendiente |
| `ok` con al menos una fuente válida | Respondida |
| `no_results`, o ninguna fuente válida tras la validación en MySQL | Sin resultados |
| Cualquier error o timeout | Error |

## Variables de entorno relacionadas

| Variable | Dónde se usa | Ejemplo de uso |
|---|---|---|
| `N8N_WEBHOOK_URL` | Backend | URL base de los webhooks de producción (`/webhook`) |
| `N8N_WEBHOOK_SECRET` | Backend y n8n | Secreto compartido enviado en el encabezado `X-Webhook-Secret` |
| `N8N_TIMEOUT_MS` | Backend | Tiempo máximo de espera por llamada (`30000` ms) |
| `SIMILARITY_THRESHOLD` | Backend | Valor que se envía en `threshold` |
| `TOP_K` | Backend | Valor que se envía en `topK` |
| `GEMINI_API_KEY` | n8n | Credencial de Gemini |
| `QDRANT_URL`, `QDRANT_COLLECTION`, `QDRANT_API_KEY` | n8n | Conexión a Qdrant |

## Decisiones tomadas
- El request de indexación (`index-article`) lleva el artículo completo; n8n no consulta MySQL.
- Todos los webhooks exigen el encabezado `X-Webhook-Secret` (variable de entorno `N8N_WEBHOOK_SECRET`).
- `N8N_TIMEOUT_MS=30000` para todas las llamadas hacia n8n.
- Se mantienen tres webhooks separados: `index-article`, `semantic-search` y `rag-assist`.