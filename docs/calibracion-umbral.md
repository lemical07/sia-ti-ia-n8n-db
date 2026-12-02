# Calibración del Umbral de Similitud (`SIMILARITY_THRESHOLD`) — SIA-TI

**Fecha de evaluación:** 2026-12-02  
**Modelo de embeddings:** `gemini-embedding-001` (`outputDimensionality: 3072`, `RETRIEVAL_DOCUMENT` al indexar y `RETRIEVAL_QUERY` al consultar)  
**Colección Qdrant:** `sia_ti_documents` (métrica `Cosine`, **30 artículos elegibles** indexados desde `03_articulos.sql` + **4 artículos no elegibles** retirados)  
**Set de evaluación:** `evaluation/evaluation-dataset.json` (**36 consultas**: 30 consultas técnicas con `articulo_esperado` en las 7 categorías + 6 consultas deliberadamente fuera de alcance sin respuesta).

---

## 1. Metodología

Cada una de las 36 consultas del dataset se ejecutó en vivo a través del endpoint real del backend (`POST http://localhost:3000/api/search/semantic`, que consulta n8n `/webhook/semantic-search`, Gemini embeddings y Qdrant) con `topK = 5` y `threshold = 0.0` para capturar las puntuaciones exactas de similitud coseno sin filtrado previo.

Con esas puntuaciones reales se evaluaron 6 umbrales candidatos (`0.55`, `0.60`, `0.65`, `0.70`, `0.75` y `0.80`) midiendo:
- **TP (Verdaderos Positivos):** consulta con respuesta esperada cuyo `articulo_esperado` aparece en el top-5 y supera el umbral.
- **FN (Falsos Negativos):** consulta con respuesta esperada que quedó bajo el umbral.
- **FP (Falsos Positivos):** consulta fuera de alcance que superó el umbral (riesgo de alucinación).
- **TN (Verdaderos Negativos):** consulta fuera de alcance correctamente rechazada (`no_results`).

---

## 2. Distribución real de similitud coseno

| Grupo de consultas | Cantidad | Mínimo | Promedio | Máximo | Acierto Top-1 | Acierto Top-5 |
|---|---:|---:|---:|---:|---:|---:|
| **Positivas (en base de conocimiento)** | 30 | `0.7610` | `0.8101` | `0.8465` | **30 / 30 (100.0%)** | **30 / 30 (100.0%)** |
| **Negativas (fuera de alcance)** | 6 | `0.5894` | `0.6239` | `0.6508` | N/A | N/A |

Existe una brecha limpia de **`0.1102`** entre la consulta negativa más alta (`0.6508`) y la consulta positiva más baja (`0.7610`), lo que confirma una separación semántica sólida con `gemini-embedding-001` a 3072 dimensiones.

---

## 3. Resultados por umbral candidato

| Umbral (`SIMILARITY_THRESHOLD`) | TP | FN | FP | TN | Precisión | Recall | F1-Score | Observación |
|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `0.55` | 30 | 0 | 6 | 0 | 83.3% | 100.0% | 90.9% | Demasiado permisivo: acepta todas las consultas fuera de alcance. |
| `0.60` | 30 | 0 | 4 | 2 | 88.2% | 100.0% | 93.8% | Aún deja pasar 4 consultas fuera de alcance. |
| `0.65` | 30 | 0 | 1 | 5 | 96.8% | 100.0% | 98.4% | Deja pasar 1 falso positivo (`0.6508`). |
| `0.70` | 30 | 0 | 0 | 6 | **100.0%** | **100.0%** | **100.0%** | Separación perfecta, margen equilibrado entre `0.6508` y `0.7610`. |
| **`0.75`** *(elegido)* | **30** | **0** | **0** | **6** | **100.0%** | **100.0%** | **100.0%** | **Máxima protección anti-alucinación (+0.0992 sobre el mayor negativo) manteniendo 100% de recall.** |
| `0.80` | 22 | 8 | 0 | 6 | 100.0% | 73.3% | 84.6% | Demasiado estricto: descarta 8 consultas válidas. |

---

## 4. Decisión final y configuración recomendada

- **`SIMILARITY_THRESHOLD=0.75`**
- **`TOP_K=5`**

### Justificación
1. Con **`0.75`** se obtiene **100.0% de precisión, 100.0% de recall y 100.0% de F1** sobre las 36 consultas reales, recuperando el artículo correcto en posición **Top-1 en 30/30 casos** y rechazando **6/6 consultas fuera de alcance** sin invocar generación en Gemini.
2. Frente a `0.70`, elegir `0.75` prioriza la regla de negocio anti-alucinación del proyecto (es preferible devolver `Sin resultados` ante una consulta ambigua que arriesgar un falso positivo), dejando casi `+0.10` de margen por encima del mayor negativo (`0.6508`).
3. Si en el futuro ingresan consultas más coloquiales o con menor solapamiento léxico, el margen seguro de ajuste hacia abajo llega hasta `0.70` sin introducir falsos positivos.
