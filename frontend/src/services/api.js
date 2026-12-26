/**
 * API client scaffold for the upcoming Python + FastAPI backend.
 *
 * Intentionally contains NO mock data or fabricated AI responses.
 * Every function performs a real HTTP request and surfaces honest
 * connection or configuration errors until the backend is running.
 */

const DEFAULT_API_BASE_URL = 'http://localhost:8000'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, '')

/**
 * Checks whether the FastAPI backend is reachable and reports its
 * configured model/storage status if provided.
 *
 * Expected endpoint (to be implemented): GET /api/health
 * @returns {Promise<{ ok: boolean, statusText: string, modelStatus?: string, storageStatus?: string, error?: string }>}
 */
export async function checkHealth() {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 3500)

  try {
    const response = await fetch(`${API_BASE_URL}/api/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })

    if (!response.ok) {
      return {
        ok: false,
        statusText: `HTTP ${response.status}`,
        error: `Backend responded with status ${response.status}.`,
      }
    }

    const data = await response.json()
    return {
      ok: true,
      statusText: 'Connected',
      modelStatus: data.model_status || data.model || 'Unknown',
      storageStatus: data.storage_status || data.storage || 'Unknown',
    }
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError'
    return {
      ok: false,
      statusText: 'Offline',
      error: isTimeout
        ? `Timed out contacting ${API_BASE_URL}.`
        : `Could not reach FastAPI backend at ${API_BASE_URL}.`,
    }
  } finally {
    clearTimeout(timeoutId)
  }
}

/**
 * Sends a passage and reader interpretations to FastAPI for Sarvam 105B
 * Perspective Exchange synthesis.
 *
 * Expected endpoint (to be implemented): POST /api/exchanges/compare
 * @param {{
 *   title: string,
 *   author: string,
 *   location: string,
 *   passage: string,
 *   perspectives: Array<{ reader: string, lens: string, interpretation: string }>
 * }} payload
 */
export async function comparePerspectives(payload) {
  const response = await fetch(`${API_BASE_URL}/api/exchanges/compare`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    let detail = `Backend returned HTTP ${response.status}.`
    try {
      const errorBody = await response.json()
      if (errorBody?.detail) {
        detail = typeof errorBody.detail === 'string'
          ? errorBody.detail
          : JSON.stringify(errorBody.detail)
      }
    } catch {
      // Response body was not JSON; retain HTTP status detail.
    }
    throw new Error(detail)
  }

  return response.json()
}
