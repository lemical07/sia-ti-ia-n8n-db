# sia-ti-ia-n8n-db

Repositorio de orquestación de inteligencia artificial para la plataforma inteligente de gestión de incidentes TI (SIA-TI). Contiene los flujos de n8n, la documentación técnica del componente de IA, el set de evaluación y scripts de soporte para indexación.

## Estado actual

**Flujos de n8n validados e integrados (RF03, RF04 y RF05):**
- `workflows/flow1-indexacion.json` (`POST /webhook/index-article`)
- `workflows/flow2-semantic-search.json` (`POST /webhook/semantic-search`)
- `workflows/flow2-rag.json` (`POST /webhook/rag-assist`)

## Rol en la arquitectura general

Este repositorio encapsula la capa de orquestación IA y recuperación aumentada por generación (RAG) dentro del ecosistema **SIA-TI**:

| Repositorio | Responsable | Enlace |
|---|---|---|
| **Orquestación IA (`sia-ti-ia-n8n-db`)** | dev3 (Lem) | https://github.com/lemical07/sia-ti-ia-n8n-db |
| **Backend Express + MySQL (`sia-ti-back-end`)** | dev1 (Dani) | https://github.com/danielAVAR/sia-ti-back-end |
| **Frontend Vanilla (`sia-ti-frontend`)** | dev2 (Wilder) | https://github.com/WilKtu/sia-ti-frontend |

- **Frontend ([`sia-ti-frontend`](https://github.com/WilKtu/sia-ti-frontend)):** nunca se comunica directamente con n8n, Qdrant ni Gemini; solo consume `/api` del backend.
- **Backend ([`sia-ti-back-end`](https://github.com/danielAVAR/sia-ti-back-end), Express + MySQL):** único consumidor autorizado de los webhooks de n8n; valida fuentes activas/verificadas en MySQL y persiste el historial de consultas, respuestas, fuentes y calificaciones.
- **Orquestación IA (`sia-ti-ia-n8n-db`):** recibe solicitudes del backend vía webhooks en n8n protegidos con `X-Webhook-Secret`, genera embeddings (`gemini-embedding-001`, 3072 dimensiones) y respuestas (`gemini-3.8-flash`) con Gemini y gestiona vectores en Qdrant (`sia_ti_documents`, métrica `Cosine`).

## Stack tecnológico

- **n8n:** orquestador de flujos en ejecución local.
- **Qdrant:** base de datos vectorial (colección `sia_ti_documents`, 3072 dimensiones, distancia `Cosine`).
- **Gemini:** embeddings (`gemini-embedding-001`) y generación RAG (`gemini-3.8-flash`).

> No agregues credenciales ni secretos al repositorio; utiliza `.env.example` como plantilla para tu archivo `.env` local.

## Flujos principales

1. **Flujo 1 — Indexación (`workflows/flow1-indexacion.json`, RF03)**
   - `Backend → POST /webhook/index-article → Gemini (RETRIEVAL_DOCUMENT) → Qdrant`
   - Usa `articleId` como ID determinista y hash SHA-256 del contenido para evitar duplicados (`indexed` / `unchanged`), y retira de Qdrant los artículos inactivos o no verificados (`removed`).
2. **Flujo 2a — Búsqueda semántica (`workflows/flow2-semantic-search.json`, RF04)**
   - `Backend → POST /webhook/semantic-search → Gemini (RETRIEVAL_QUERY) → Qdrant`
   - Devuelve de 3 a 5 resultados ordenados por similitud sobre `threshold` sin generar texto (`ok` / `no_results`).
3. **Flujo 2b — Asistencia RAG (`workflows/flow2-rag.json`, RF05)**
   - `Backend → POST /webhook/rag-assist → Gemini (RETRIEVAL_QUERY) → Qdrant → filtro por umbral → Gemini (generación)`
   - Si no hay fuentes sobre el umbral, **no llama a Gemini para generar** y responde `no_results`.

---

## Guía para levantar los servicios y probar de extremo a extremo

### 1. Variables de entorno (`.env`)

Crea tu archivo `.env` local (nunca lo subas a Git) a partir de `.env.example` tanto en este repositorio como en `sia-ti-back-end`:

| Variable | Uso | Ejemplo de referencia |
|---|---|---|
| `GEMINI_API_KEY` | Clave de Google AI Studio (n8n) | *(credencial privada)* |
| `GEMINI_EMBEDDING_MODEL` | Modelo de embeddings | `gemini-embedding-001` |
| `GEMINI_GENERATION_MODEL` | Modelo de generación RAG | `gemini-3.8-flash` |
| `QDRANT_URL` | URL de tu instancia Qdrant | `https://<cluster>.qdrant.io` o `http://localhost:6333` |
| `QDRANT_COLLECTION` | Nombre de la colección vectorial | `sia_ti_documents` |
| `QDRANT_API_KEY` | API key de Qdrant (n8n) | *(credencial privada)* |
| `N8N_WEBHOOK_URL` | URL base de webhooks de producción en n8n (sin `/webhook-test/`) | `http://localhost:5678/webhook` |
| `N8N_WEBHOOK_SECRET` | Secreto compartido para el header `X-Webhook-Secret` | *(secreto privado)* |
| `N8N_TIMEOUT_MS` | Tiempo máximo de espera del backend hacia n8n | `30000` |
| `SIMILARITY_THRESHOLD` | Umbral mínimo de similitud (0 a 1) | `0.75` |
| `TOP_K` | Cantidad máxima de fuentes (3 a 5) | `5` |

### 2. Verificar Qdrant
Asegúrate de que la colección `sia_ti_documents` exista con estado `green`, dimensión `3072` y métrica `Cosine`.

### 3. Levantar n8n e importar los flujos
1. Inicia n8n en local asegurándote de exponer la variable `QDRANT_URL` en su entorno:
   ```powershell
   $env:QDRANT_URL="https://<tu-instancia-qdrant>"
   npx n8n start
   ```
2. Abre `http://localhost:5678` y crea las **3 credenciales de tipo Header Auth**:
   - `Webhook Secret Header Auth`: Header `X-Webhook-Secret` → valor de `N8N_WEBHOOK_SECRET`
   - `Qdrant Header Auth`: Header `api-key` → valor de `QDRANT_API_KEY`
   - `Gemini Header Auth`: Header `x-goog-api-key` → valor de `GEMINI_API_KEY`
3. Ve a **Workflows → Import from File** e importa y **activa** los 3 archivos:
   - `workflows/flow1-indexacion.json`
   - `workflows/flow2-semantic-search.json`
   - `workflows/flow2-rag.json`

### 4. Levantar MySQL y el Backend (`sia-ti-back-end`)
1. Verifica que tu servidor MySQL local esté activo y con el esquema `sql/schema.sql` cargado.
2. En la carpeta `sia-ti-back-end`, instala dependencias y levanta el servidor:
   ```powershell
   cd ..\sia-ti-back-end
   npm install
   npm run dev
   ```
3. Comprueba que el backend responde en `http://localhost:3000/api/version`.

### 5. Levantar el Frontend (`sia-ti-frontend`)
1. En la carpeta `sia-ti-frontend`, sirve los archivos estáticos en local (por ejemplo con `npx serve` o Live Server de tu editor):
   ```powershell
   cd ..\sia-ti-frontend
   npx serve -l 5500 .
   ```
2. Abre `http://localhost:5500` en el navegador. Por defecto apunta a `http://localhost:3000` (`js/config.js`).

### 6. Pruebas desde el Frontend ya conectado con Backend y n8n
1. **Indexación (Flujo 1 — `conocimiento.html`):**
   - Crea o edita un artículo, actívalo y márcalo como verificado, o pulsa el botón **Reindexar**.
   - El frontend llama a `POST /api/knowledge/:id/index` o `POST /api/knowledge/reindex` → el backend envía el artículo a `POST /webhook/index-article` en n8n → Qdrant guarda el vector.
   - Desactiva un artículo y verifica que su vector se retira de Qdrant (`removed`).
2. **Asistente RAG (Flujo 2 — `asistente.html`):**
   - **Caso con información (Prueba 1):** ingresa un ID de incidente existente y una descripción relacionada con un artículo activo/verificado → debe mostrar solución, pasos, tarjetas de fuentes con `% similitud` y el selector de calificación (1 a 5 estrellas).
   - **Caso sin información (Prueba 3):** ingresa una consulta ajena a la base de conocimiento → debe mostrar el estado **Sin resultados relevantes** sin inventar solución.
   - **Caso descripción vacía (Prueba 7):** intenta enviar el formulario vacío → se rechaza antes de ejecutar el flujo.
3. **Historial (RF08 — `historial.html`):**
   - Consulta por el ID del incidente probado y verifica que aparezcan las consultas con sus estados (`RESPONDIDA`, `SIN_RESULTADOS` o `ERROR`), respuestas y calificación.

---

## Estructura del repositorio

```text
sia-ti-ia-n8n-db/
├── README.md                          # Documentación general, arquitectura y guía de arranque
├── AI_USAGE.md                        # Plantilla de registro del uso de herramientas de IA
├── .gitignore                         # Exclusiones de entorno local, datos de n8n/Qdrant y logs
├── .env.example                       # Plantilla de variables de entorno sin valores
├── workflows/                         # Flujos exportados de n8n en formato JSON
│   ├── flow1-indexacion.json          # Flujo de indexación y actualización en Qdrant (RF03)
│   ├── flow2-semantic-search.json     # Flujo de búsqueda semántica en Qdrant (RF04)
│   └── flow2-rag.json                 # Flujo de consulta RAG con Qdrant y Gemini (RF05)
├── docs/                              # Documentación técnica del componente de IA
│   ├── contrato-webhooks.md           # Contrato JSON de webhooks acordado con el backend
│   ├── prompts.md                     # Prompts del sistema RAG y su justificación
│   └── calibracion-umbral.md          # Calibración y justificación del umbral de similitud
├── evaluation/                        # Set de evaluación de consultas RAG
│   └── README.md                      # Formato esperado del set de evaluación entregado por dev2 (Wilder)
└── scripts/                           # Utilidades de mantenimiento de la base vectorial
    └── reindex-all.js                 # Script de reindexación completa
```

## Responsables por carpeta

| Ruta | Responsable | Rol de los demás |
|---|---|---|
| `workflows/` | dev3 (Lem) — dueño | dev1 (Dani) y dev2 (Wilder) revisan PRs |
| `scripts/reindex-all.js` | dev3 (Lem) — dueño | dev1 (Dani) revisa |
| `docs/prompts.md`, `docs/calibracion-umbral.md` | dev3 (Lem) — dueño | dev2 (Wilder) aporta resultados del set de evaluación |
| `docs/contrato-webhooks.md` | dev3 (Lem) y dev1 (Dani) — colaboran | Se acuerda con el backend; cambios por PR |
| `evaluation/` | dev2 (Wilder) — aporta ~30 consultas con artículo esperado | dev3 (Lem) lo consume para calibrar el umbral |
| `.env.example` | dev3 (Lem) — dueño | dev1 (Dani) lo sincroniza con el `.env.example` del backend |
| `AI_USAGE.md` | Todos los desarrolladores escriben su sección | dev3 (Lem) consolida en este repo |
| `README.md`, `.gitignore` | dev3 (Lem) — dueño | Cambios de otros desarrolladores por PR |

## Estrategia de ramas

- `main`: rama estable; solo recibe merges o pull requests cuando una versión está validada y estable.
- `dev`: rama principal de integración creada desde `main`.
- `feature/*`: nuevas funcionalidades, flujos o mejoras, creadas desde `dev`.
- `fix/*`: correcciones de errores, creadas desde `dev`.

## Convención de commits

Se utiliza **Conventional Commits** en inglés, en minúsculas, en una sola línea y sin punto final:

```text
tipo(scope): description
```
