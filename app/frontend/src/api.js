// Where the FastAPI backend runs. Every component that talks to the backend imports this.
export const API_BASE = 'http://localhost:8000'

// Sends one interaction to the backend, which appends it to backend/data/audit_log.json.
// It does not wait for the answer, so logging never slows the screen down.
// entry = { participant_id, set_id, condition, event, details }
export function logEvent(entry) {
  fetch(`${API_BASE}/api/audit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ details: {}, ...entry, client_time: new Date().toISOString() }),
  }).catch(() => {
    console.warn('Could not log event (is the backend running?):', entry.event)
  })
}
