# Prompts del Sistema IA (RAG y Embeddings) — SIA-TI

Este documento define y justifica los prompts y plantillas enviadas a los modelos de **Google Gemini** desde los workflows de **n8n** (`workflows/flow1-indexacion.json` y `workflows/flow2-rag.json`).

---

## 1. Plantilla de texto para indexación (Flujo 1 — `index-article`, RF03)

- **Modelo:** `gemini-embedding-001`
- **Task type:** `RETRIEVAL_DOCUMENT`
- **Dimensión (`outputDimensionality`):** `3072`
- **Métrica en Qdrant (`sia_ti_documents`):** `Cosine`

### Texto enviado al endpoint `embedContent`
```text
Titulo: {{title}}
Categoria: {{category}}
Problema: {{problem}}
Sintomas: {{symptoms}}
Causa: {{cause}}
Solucion: {{solution}}
```

### Justificación técnica
- Concatenar los 6 campos estructurados con etiquetas explícitas mejora la recuperación semántica tanto cuando el técnico describe síntomas observables como cuando busca por error específico o tecnología.
- El hash del contenido (`SHA-256` de `title + problem + symptoms + cause + solution`) se guarda en el payload de Qdrant junto con el artículo completo para evitar re-embeber artículos sin cambios (`unchanged`) y para proveer contexto completo al Flujo 2 RAG sin que n8n consulte MySQL.

---

## 2. Prompt de generación anti-alucinación (Flujo 2 — `rag-assist`, RF05)

- **Modelo de embedding de consulta:** `gemini-embedding-001` (`taskType: "RETRIEVAL_QUERY"`, `outputDimensionality: 3072`)
- **Modelo de generación:** `gemini-2.5-flash` / `gemini-2.5-flash-lite` (configurable en el nodo `Generar respuesta Gemini`)
- **Parámetros de generación (`generationConfig`):**
  ```json
  {
    "temperature": 0.2,
    "responseMimeType": "application/json"
  }
  ```

### Prompt exacto enviado a Gemini (nodo `Filtrar y armar contexto`)
```text
Eres un asistente tecnico de soporte TI. Responde UNICAMENTE usando las fuentes proporcionadas. Si las fuentes no contienen la solucion, indica que no hay informacion suficiente. No inventes pasos ni datos.

Incidente: {{query}}

Fuentes:
Fuente 1 (articleId: {{articleId}}, titulo: {{title}}, categoria: {{category}}):
{{payload_json}}

Devuelve UNICAMENTE un JSON valido con esta estructura: {"answer": "resumen corto", "steps": ["paso 1", "paso 2"]}
```

---

## 3. Justificación de diseño y guardrails anti-alucinación

1. **Corte previo por umbral (sin llamar a Gemini):** si Qdrant no devuelve ningún artículo con similitud `>= SIMILARITY_THRESHOLD`, el nodo `Hay fuentes` desvía directamente a `Responder sin resultados` (`status: "no_results"`, `answer: null`, `steps: []`, `sources: []`). Gemini **no se invoca**, eliminando el riesgo de alucinación ante temas fuera de alcance (Prueba 3).
2. **Temperatura baja (`0.2`):** reduce la aleatoriedad en la generación y favorece respuestas deterministas y fieles a los procedimientos documentados en las fuentes recuperadas.
3. **Salida JSON estricta (`responseMimeType: "application/json"`):** garantiza que el nodo `Formatear respuesta RAG` obtenga siempre `answer` (resumen corto) y `steps` (arreglo de pasos accionables) para cumplir el contrato con el backend Express y renderizar listas limpias en `asistente.html`.
4. **Doble verificación de fuentes en MySQL:** el backend (`aiAssist.service.js`) vuelve a validar contra MySQL que cada `articleId` citado por n8n exista y esté activo y verificado antes de persistir la respuesta (`RESPONDIDA`). Si ninguna fuente es válida, la consulta pasa a `SIN_RESULTADOS`.
