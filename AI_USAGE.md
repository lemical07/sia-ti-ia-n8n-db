# Registro de Uso de IA (AI_USAGE)

Plantilla para documentar el uso de herramientas de inteligencia artificial durante el desarrollo y mantenimiento de este repositorio.

## Herramientas de IA usadas

- _Por definir (nombre de la herramienta, modelo y propósito general)._

## Participación

- _Por definir (alcance de la asistencia de IA frente al trabajo manual del equipo)._

## Componentes asistidos

- _Por definir (flujos de n8n, documentación, prompts, scripts de utilidad, evaluación, etc.)._

## Decisiones técnicas

- _Por definir (decisiones revisadas, validadas o ajustadas por el desarrollador responsable a partir de sugerencias de IA)._

---

## Aporte de W (Developer Front — Set de evaluación W-08)

### Herramientas de IA usadas

- Asistente de programación con IA (Gemini) para redactar, estructurar y validar el set de evaluación de consultas RAG.

### Participación

- La IA asistió en la generación inicial de variantes de consultas realistas de incidentes TI y casos fuera de alcance, y en los scripts de validación de formato JSON/CSV.
- W revisó la cobertura por categoría, la coherencia de los artículos esperados y la ejecución de las pruebas de integridad del dataset.

### Componentes asistidos

- `evaluation/evaluation-dataset.json`: 36 consultas (30 consultas técnicas con artículo esperado en las 7 categorías oficiales de incidentes + 6 consultas deliberadamente sin respuesta en la base de conocimiento).
- `evaluation/evaluation-dataset.csv`: exportación tabular equivalente con columnas `id`, `consulta`, `articulo_esperado`, `categoria` y `resultado_esperado`.

### Decisiones técnicas

- Se entregaron ambos formatos (`JSON` y `CSV`) sincronizados desde la misma fuente para facilitar el consumo por scripts en Node.js o Python sin depender de un formato único.
- Se utilizó codificación UTF-8 sin BOM, alineada con las convenciones del repositorio.
- Para las 6 consultas fuera de alcance se usó `null` en JSON y cadena vacía en CSV en `articulo_esperado`, con prefijo `SIN_RESPUESTA:` en `resultado_esperado` para distinguir inequívocamente falsos positivos durante la calibración del umbral de similitud.
