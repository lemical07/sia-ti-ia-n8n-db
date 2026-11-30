# sia-ti-ia-n8n-db

Repositorio de orquestación de inteligencia artificial para la plataforma inteligente de gestión de incidentes TI (SIA-TI). Contiene únicamente los flujos de n8n, la configuración local de n8n y Qdrant, scripts de soporte para indexación y la documentación técnica del componente de IA.

## Estado actual

**Estructura inicial, sin implementación.** Los archivos de flujos, scripts y documentación están preparados como base para el desarrollo posterior sobre `dev`.

## Rol en la arquitectura general

Este repositorio encapsula la capa de orquestación IA y recuperación aumentada por generación (RAG):

- **Frontend:** nunca se comunica directamente con n8n, Qdrant ni Gemini.
- **Backend (Express):** único consumidor autorizado de los webhooks de n8n; gestiona la lógica de negocio y la persistencia principal.
- **Orquestación IA (`sia-ti-ia-n8n-db`):** recibe solicitudes del backend vía webhooks en n8n, genera embeddings y respuestas con Gemini y consulta o actualiza vectores en Qdrant.

## Stack tecnológico

- **n8n:** orquestador de flujos en ejecución local.
- **Qdrant:** base de datos vectorial en ejecución local.
- **Gemini:** generación de embeddings y respuestas en el flujo RAG.

> Toda la ejecución se realiza en entorno local. No agregues credenciales ni secretos al repositorio; utiliza `.env.example` como referencia para tu archivo `.env` local.

## Flujos principales

1. **Flujo 1 — Indexación (`workflows/flow1-indexacion.json`)**
   - `Backend → n8n → embeddings Gemini → Qdrant`
   - Indexa la base de conocimiento evitando duplicados y soportando actualización de registros existentes.

2. **Flujo 2 — RAG (`workflows/flow2-rag.json`)**
   - `Incidente → embedding → consulta en Qdrant → filtro por umbral → contexto → generación con Gemini → respuesta, fuentes y similitudes`
   - Recupera los fragmentos relevantes por encima del umbral configurado y devuelve una respuesta fundamentada junto con sus fuentes y puntajes de similitud.

## Estructura del repositorio

```text
sia-ti-ia-n8n-db/
├── README.md                    # Documentación general, arquitectura y convenciones del repo
├── AI_USAGE.md                  # Plantilla de registro del uso de herramientas de IA
├── .gitignore                   # Exclusiones de entorno local, datos de n8n/Qdrant y logs
├── .env.example                 # Plantilla de variables de entorno sin valores
├── workflows/                   # Flujos exportados de n8n en formato JSON
│   ├── flow1-indexacion.json    # Flujo de indexación y actualización en Qdrant
│   └── flow2-rag.json           # Flujo de consulta RAG con Qdrant y Gemini
├── docs/                        # Documentación técnica del componente de IA
│   ├── contrato-webhooks.md     # Contrato JSON de webhooks acordado con el backend
│   ├── prompts.md               # Prompts del sistema RAG y su justificación
│   └── calibracion-umbral.md    # Calibración y justificación del umbral de similitud
├── evaluation/                  # Set de evaluación de consultas RAG
│   └── README.md                # Formato esperado del set de evaluación entregado por W
└── scripts/                     # Utilidades de mantenimiento de la base vectorial
    └── reindex-all.js           # Script de reindexación completa (pendiente de implementación)
```

## Responsables por carpeta

| Ruta | Responsable | Rol de los demás |
|---|---|---|
| `workflows/` | L (dueño) | D y W solo revisan PRs |
| `scripts/reindex-all.js` | L (dueño) | D revisa |
| `docs/prompts.md`, `docs/calibracion-umbral.md` | L (dueño) | W aporta resultados del set de evaluación |
| `docs/contrato-webhooks.md` | L y D (colaboran) | Se acuerda con el backend; cambios por PR |
| `evaluation/` | W (aporta ~30 consultas con artículo esperado) | L lo consume para calibrar el umbral |
| `.env.example` | L (dueño) | D lo sincroniza con el `.env.example` del backend |
| `AI_USAGE.md` | Todos escriben su sección | L consolida en este repo |
| `README.md`, `.gitignore` | L (dueño) | Cambios de otros por PR |

## Estrategia de ramas

- `main`: rama estable; solo recibe merges o pull requests cuando una versión está validada y estable. No se hacen commits directos a `main` una vez iniciada la implementación.
- `dev`: rama principal de integración creada desde `main`.
- `feature/*`: nuevas funcionalidades, flujos o mejoras, creadas desde `dev`.
- `fix/*`: correcciones de errores, creadas desde `dev`.

## Convención de commits

Se utiliza **Conventional Commits** en inglés, en minúsculas, en una sola línea y sin punto final:

```text
tipo(scope): description
```

Ejemplos:

- `chore(repo): create initial folder structure`
- `chore(config): add gitignore and env.example`
- `docs(ai): add ai usage template`
- `docs(readme): document architecture and repo structure`
