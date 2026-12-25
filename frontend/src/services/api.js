const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const TOKEN_KEY = 'predixora_token'

if (import.meta.env.PROD && !API_BASE) {
  // Surface misconfigured production builds immediately instead of silently calling the static host
  console.error(
    '[PREDIXORA AI] VITE_API_BASE_URL is not set. Configure it in Vercel Project Settings → Environment Variables.'
  )
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

async function request(path, options = {}) {
  const token = getToken()
  const headers = { ...(options.headers || {}) }

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json'
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  })

  if (options.responseType === 'blob') {
    if (!res.ok) {
      let message = 'Download failed.'
      try {
        const data = await res.json()
        message = data.detail || message
      } catch {
        // ignore JSON parse failure
      }
      throw new Error(message)
    }
    return res.blob()
  }

  let data = null
  const text = await res.text()
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = { detail: text }
    }
  }

  if (!res.ok) {
    const err = new Error(
      typeof data?.detail === 'string'
        ? data.detail
        : Array.isArray(data?.detail)
          ? data.detail.map((d) => `${d.loc?.slice(-1)[0] || 'field'}: ${d.msg}`).join(', ')
          : `Request failed (${res.status})`
    )
    err.status = res.status
    throw err
  }
  return data
}

export const api = {
  // Health & Model
  health: () => request('/api/health'),
  modelStatus: () => request('/api/model/status'),

  // Auth
  register: (payload) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  me: () => request('/api/auth/me'),

  // Users
  updateProfile: (payload) =>
    request('/api/users/me', { method: 'PUT', body: JSON.stringify(payload) }),
  changePassword: (payload) =>
    request('/api/users/me/password', { method: 'PUT', body: JSON.stringify(payload) }),

  // Dashboard
  dashboardSummary: () => request('/api/dashboard/summary'),

  // Machines
  listMachines: () => request('/api/machines'),
  getMachine: (id) => request(`/api/machines/${id}`),
  createMachine: (payload) =>
    request('/api/machines', { method: 'POST', body: JSON.stringify(payload) }),
  updateMachine: (id, payload) =>
    request(`/api/machines/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteMachine: (id) => request(`/api/machines/${id}`, { method: 'DELETE' }),

  // Sensors
  listSensors: (machineId, limit = 120) => {
    const qs = new URLSearchParams({ limit: String(limit) })
    if (machineId) qs.set('machine_id', String(machineId))
    return request(`/api/sensors?${qs.toString()}`)
  },
  createSensor: (payload) =>
    request('/api/sensors', { method: 'POST', body: JSON.stringify(payload) }),
  uploadCsv: (machineId, file) => {
    const form = new FormData()
    form.append('machine_id', String(machineId))
    form.append('file', file)
    return request('/api/sensors/upload-csv', { method: 'POST', body: form })
  },

  // Predictions
  listPredictions: (machineId, limit = 100) => {
    const qs = new URLSearchParams({ limit: String(limit) })
    if (machineId) qs.set('machine_id', String(machineId))
    return request(`/api/predictions?${qs.toString()}`)
  },
  runPrediction: (payload) =>
    request('/api/predictions', { method: 'POST', body: JSON.stringify(payload) }),

  // Analytics
  analyticsTrends: (machineId, limit = 120) => {
    const qs = new URLSearchParams({ limit: String(limit) })
    if (machineId) qs.set('machine_id', String(machineId))
    return request(`/api/analytics/trends?${qs.toString()}`)
  },
  analyticsPredictions: (machineId, limit = 80) => {
    const qs = new URLSearchParams({ limit: String(limit) })
    if (machineId) qs.set('machine_id', String(machineId))
    return request(`/api/analytics/predictions?${qs.toString()}`)
  },
  featureImportance: () => request('/api/analytics/feature-importance'),
  modelDiagnosis: () => request('/api/analytics/diagnosis'),

  // Reports
  reportsSummary: () => request('/api/reports/summary'),
  downloadFleetPdf: () => request('/api/reports/summary/pdf', { responseType: 'blob' }),
  downloadMachinePdf: (machineId) =>
    request(`/api/reports/machine/${machineId}/pdf`, { responseType: 'blob' }),
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
