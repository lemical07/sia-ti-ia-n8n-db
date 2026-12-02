# Registro de Uso de IA (AI_USAGE)

Registro del uso de herramientas de inteligencia artificial durante el desarrollo, pruebas y documentación del componente de IA y sus integraciones en SIA-TI.

---

## Aporte de dev3 (Lem — Developer AI: Workflows n8n, Capa IA Backend, Frontend Asistente/Historial/Dashboard)

### Herramientas de IA usadas

- **Antigravity (Google Deepmind / Gemini):** asistencia técnica en modo tutoría, generación de workflows JSON exportables de n8n (excepción autorizada en Fase 0), implementación de módulos de integración bajo solicitud explícita de dev3 (Lem), pruebas automatizadas y auditorías técnicas.

### Participación

- **Flujos n8n (`sia-ti-ia-n8n-db`):** diseño y generación de los workflows exportables (`flow1-indexacion.json`, `flow2-semantic-search.json`, `flow2-rag.json`). dev3 (Lem) importó, configuró credenciales locales (Gemini, Qdrant, Header Auth), ejecutó pruebas manuales y ajustó el payload completo en Qdrant (`problem`, `symptoms`, `cause`, `solution`) y la validación `200/404` en `Evaluar hash`.
- **Backend y Frontend:** por tiempos de entrega y bajo solicitud explícita de dev3 (Lem), la IA generó el código completo de los módulos asignados, validados mediante `node --check`, `node --test` (14/14 pruebas en verde en integración local) y pruebas en vivo contra MySQL, n8n y Qdrant.

### Componentes asistidos

- **`sia-ti-ia-n8n-db`:**
  - `workflows/flow1-indexacion.json`, `workflows/flow2-semantic-search.json`, `workflows/flow2-rag.json`
  - `docs/contrato-webhooks.md` (v1.0 aprobado en PR #1), `docs/prompts.md`, `docs/calibracion-umbral.md`, `README.md`
  - `scripts/reindex-all.js` (validado en vivo: `29 indexed`, `1 unchanged`, `4 removed`, `0 fallidos`)
- **`sia-ti-back-end`:**
  - `src/config/ai.config.js`, `src/integrations/n8n.errors.js`, `src/integrations/n8n.client.js`, `src/integrations/n8n.mapper.js`, `src/services/aiAssist.service.js`, `src/services/articleIndexing.service.js`, `tests/n8n.integration.test.js`, `.env.example`
- **`sia-ti-frontend`:**
  - `asistente.html`, `historial.html`, `css/asistente.css`, `js/api/assist.api.js`, `js/components/sourceCard.js`, `js/components/stars.js`, `js/pages/asistente.js`, `js/pages/historial.js`
  - `index.html`, `css/dashboard.css`, `js/api/analytics.api.js`, `js/components/charts.js`, `js/pages/dashboard.js` (Dashboard RF07 en SVG puro, PR #15 sujeto a coordinación con dev1 (Dani))

### Decisiones técnicas

- Se estandarizó `gemini-embedding-001` con `outputDimensionality: 3072`, `RETRIEVAL_DOCUMENT` al indexar y `RETRIEVAL_QUERY` al consultar sobre la colección `sia_ti_documents` (`Cosine`).
- Se garantizó que el frontend nunca llame directamente a n8n, Qdrant ni Gemini, que todos los datos del servidor se inserten con `textContent` (sin `innerHTML`), y que ningún secreto real se guarde en el repositorio ni en los workflows JSON.
- Se calibró `SIMILARITY_THRESHOLD` con el set real de 36 consultas (`evaluation/evaluation-dataset.json`) contra los 30 artículos elegibles indexados en Qdrant.

---

## Aporte de dev2 (Wilder — Developer Front: Set de evaluación W-08)

### Herramientas de IA usadas

- Asistente de programación con IA (Gemini) para redactar, estructurar y validar el set de evaluación de consultas RAG.

### Participación

- La IA asistió en la generación inicial de variantes de consultas realistas de incidentes TI y casos fuera de alcance, y en los scripts de validación de formato JSON/CSV.
- dev2 (Wilder) revisó la cobertura por categoría, la coherencia de los artículos esperados y la ejecución de las pruebas de integridad del dataset.

### Componentes asistidos

- `evaluation/evaluation-dataset.json`: 36 consultas (30 consultas técnicas con artículo esperado en las 7 categorías oficiales de incidentes + 6 consultas deliberadamente sin respuesta en la base de conocimiento).
- `evaluation/evaluation-dataset.csv`: exportación tabular equivalente con columnas `id`, `consulta`, `articulo_esperado`, `categoria` y `resultado_esperado`.

### Decisiones técnicas

- Se entregaron ambos formatos (`JSON` y `CSV`) sincronizados desde la misma fuente para facilitar el consumo por scripts en Node.js o Python sin depender de un formato único.
- Se utilizó codificación UTF-8 sin BOM, alineada con las convenciones del repositorio.
- Para las 6 consultas fuera de alcance se usó `null` en JSON y cadena vacía en CSV en `articulo_esperado`, con prefijo `SIN_RESPUESTA:` en `resultado_esperado` para distinguir inequívocamente falsos positivos durante la calibración del umbral de similitud.
