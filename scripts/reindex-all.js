/**
 * Script de reindexacion completa de la base de conocimiento hacia Qdrant.
 * Llama unicamente al endpoint del backend Express (POST /api/knowledge/reindex),
 * ya que solo el backend se comunica con MySQL y n8n.
 *
 * Uso:
 *   BACKEND_URL=http://localhost:3000 node scripts/reindex-all.js
 */

const URL_BACKEND_DEFECTO = 'http://localhost:3000';
const TIEMPO_ESPERA_MS = 120000;

function obtenerUrlBase() {
  const cruda = (process.env.BACKEND_URL || URL_BACKEND_DEFECTO).trim();
  return cruda.replace(/\/+$/, '');
}

async function ejecutarReindexacion() {
  const urlBase = obtenerUrlBase();
  const urlDestino = `${urlBase}/api/knowledge/reindex`;
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TIEMPO_ESPERA_MS);

  try {
    const respuesta = await fetch(urlDestino, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
      signal: controlador.signal,
    });

    const cuerpo = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) {
      console.error(`Error HTTP ${respuesta.status} al reindexar: ${cuerpo.message || 'Error desconocido'}`);
      process.exitCode = 1;
      return;
    }

    const resumen = cuerpo.data || cuerpo;
    const indexed = Number(resumen.indexed ?? 0);
    const unchanged = Number(resumen.unchanged ?? 0);
    const removed = Number(resumen.removed ?? 0);
    const fallidos = Number(resumen.failed ?? resumen.fallidos ?? 0);

    console.log('Resumen de reindexacion:');
    console.log(`  indexed:   ${indexed}`);
    console.log(`  unchanged: ${unchanged}`);
    console.log(`  removed:   ${removed}`);
    console.log(`  fallidos:  ${fallidos}`);

    if (fallidos > 0) {
      process.exitCode = 1;
    }
  } catch (error) {
    const detalle = error.name === 'AbortError'
      ? 'Tiempo de espera agotado al contactar el backend'
      : error.message;
    console.error(`No se pudo completar la reindexacion: ${detalle}`);
    process.exitCode = 1;
  } finally {
    clearTimeout(temporizador);
  }
}

ejecutarReindexacion();
