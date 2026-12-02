# Set de Evaluación RAG (`evaluation/`) — SIA-TI

Esta carpeta contiene el conjunto oficial de pruebas de calidad y calibración del motor de recuperación semántica y asistencia RAG (**RF04** y **RF05**), elaborado por **dev2 (Wilder)** y validado/calibrado en vivo por **dev3 (Lem)**.

---

## 1. Archivos incluidos

| Archivo | Formato | Contenido |
|---|---|---|
| `evaluation-dataset.json` | JSON (UTF-8 sin BOM) | 36 consultas estructuradas (`30` técnicas con artículo esperado + `6` fuera de alcance). |
| `evaluation-dataset.csv` | CSV (UTF-8 sin BOM) | Exportación tabular equivalente (`37` líneas: encabezado + `36` filas). |

### Estructura de columnas / campos

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | texto | Identificador único (`EVAL-01` a `EVAL-36`). |
| `consulta` | texto | Descripción realista del incidente reportado por un usuario/técnico. |
| `articulo_esperado` | texto o `null` | Título exacto del artículo esperado en `03_articulos.sql` (`null` / vacío en las 6 consultas fuera de alcance). |
| `categoria` | texto | Una de las 7 categorías oficiales de incidentes o `Fuera de alcance`. |
| `resultado_esperado` | texto | Orientación esperada o prefijo `SIN_RESPUESTA:` para casos negativos. |

---

## 2. Validaciones QA y cómo ejecutarlas

### A. Integridad offline del dataset (PowerShell)
Verifica que el JSON sea válido, que no existan consultas vacías y que los conteos coincidan (`30` positivas + `6` negativas):

```powershell
$items = Get-Content -Raw evaluation\evaluation-dataset.json | ConvertFrom-Json
$pos = ($items | Where-Object { $_.articulo_esperado }).Count
$neg = ($items | Where-Object { -not $_.articulo_esperado }).Count
$vacias = ($items | Where-Object { -not $_.consulta -or $_.consulta.Trim() -eq "" }).Count
Write-Output "Total=$($items.Count) | Positivas=$pos | Negativas=$neg | Vacias=$vacias"
```

### B. Evaluación en vivo contra el motor semántico (`POST /api/search/semantic`)
Con el **Backend Express** (`http://localhost:3000`), **n8n** (`http://localhost:5678`) y los **30 artículos elegibles** indexados en Qdrant (`node scripts\reindex-all.js`):

```powershell
$items = Get-Content -Raw evaluation\evaluation-dataset.json | ConvertFrom-Json
$tp = 0; $fn = 0; $fp = 0; $tn = 0
foreach ($it in $items) {
  $body = @{ query = $it.consulta; topK = 5; threshold = 0.75 } | ConvertTo-Json
  $res = Invoke-RestMethod -Uri "http://localhost:3000/api/search/semantic" -Method Post -ContentType "application/json" -Body $body
  $hit = $res.status -eq "ok" -and ($res.results | Where-Object { $_.title -eq $it.articulo_esperado }).Count -gt 0
  if ($it.articulo_esperado) { if ($hit) { $tp++ } else { $fn++ } }
  else { if ($res.status -eq "ok") { $fp++ } else { $tn++ } }
}
Write-Output "TP=$tp FN=$fn FP=$fp TN=$tn"
```

---

## 3. Resultados reales verificados (`SIMILARITY_THRESHOLD = 0.75`, `TOP_K = 5`)

| Métrica | Resultado medido | Criterio |
|---|---:|---|
| **Consultas positivas evaluadas** | `30 / 30` | Cobertura completa de las 7 categorías oficiales |
| **Acierto Top-1** | **30 / 30 (100.0%)** | El artículo esperado aparece en primera posición |
| **Consultas fuera de alcance rechazadas (`TN`)** | **6 / 6 (100.0%)** | `0` falsos positivos (`no_results` sin llamar a Gemini) |
| **Similitud coseno positivas (mín / prom / máx)** | `0.7610` / `0.8101` / `0.8465` | Todas por encima de `0.75` |
| **Similitud coseno negativas (mín / prom / máx)** | `0.5894` / `0.6239` / `0.6508` | Todas por debajo de `0.75` (margen `+0.0992`) |
| **Precisión / Recall / F1-Score** | **100.0% / 100.0% / 100.0%** | Ver desglose completo en [`../docs/calibracion-umbral.md`](../docs/calibracion-umbral.md) |
