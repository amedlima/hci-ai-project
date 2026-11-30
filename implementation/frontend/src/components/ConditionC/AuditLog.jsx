import { useEffect, useState } from 'react'
import 'github-markdown-css/github-markdown-light.css' // the audit record looks like a Markdown file on GitHub
import { API_BASE } from '../../api.js'

// Condition C: the audit record, in a window over the whole screen.
// It answers the three questions a third person would ask (UR-08):
//   what did the AI agent produce, what did the reviewer check and decide, and was it signed off?
// The decisions come from TaskScreen's current state (always exact); everything that happened
// (sources opened, decisions, undo, sign-off attempts) comes from audit_log.json via the backend.
// It contains no correctness information, so it is safe to show to the participant.
function AuditLog({ participantId, setId, condition, client, claims, judgements, documents, onClose }) {
  const [events, setEvents] = useState(null) // this task's logged events, null until they arrive
  const [error, setError] = useState(null)

  useEffect(() => {
    let ignore = false
    async function loadEvents() {
      try {
        const response = await fetch(`${API_BASE}/api/audit/${participantId}/${setId}/${condition}`)
        const json = await response.json()
        if (ignore) return
        if (response.ok) setEvents(json)
        else setError(typeof json.detail === 'string' ? json.detail : 'the log could not be read')
      } catch {
        if (!ignore) setError('Could not reach the backend. Is it running on port 8000?')
      }
    }
    loadEvents()
    return () => { ignore = true }
  }, [participantId, setId, condition])

  // claim_id -> "Claim 4"
  const claimNumber = {}
  for (const claim of claims) claimNumber[claim.claim_id] = `Claim ${claim.order}`

  // element_id -> "D2 §1 Net profit after tax", so opened sources are readable
  const elementName = {}
  for (const doc of documents) {
    for (const section of doc.sections) {
      for (const row of section.rows) elementName[row.element_id] = `${section.ref} ${row.cells[0]}`
      for (const paragraph of section.paragraphs) elementName[paragraph.element_id] = `${section.ref} paragraph`
    }
  }

  // Time since the task was opened, as mm:ss
  const startTime = events?.length ? new Date(events[0].client_time) : null
  function elapsed(clientTime) {
    if (!startTime) return ''
    const seconds = Math.max(0, Math.round((new Date(clientTime) - startTime) / 1000))
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  }

  // One logged event as a readable sentence
  function describe(entry) {
    const d = entry.details ?? {}
    const claim = claimNumber[d.claim_id] ?? d.claim_id
    switch (entry.event) {
      case 'task_opened': return 'Task opened'
      case 'sentence_selected': return d.automatic ? `${claim} selected automatically when the task opened` : `${claim} selected`
      case 'sentence_deselected': return `${claim} unselected`
      case 'source_opened': return `Source for ${claim} shown: ${elementName[d.element_id] ?? d.element_id}`
      case 'changes_tab_opened':
        return d.from_claim_id
          ? `"Changes since last year" tab opened from ${claimNumber[d.from_claim_id] ?? d.from_claim_id}`
          : '"Changes since last year" tab opened'
      case 'full_summary_opened': return 'Full summary opened'
      case 'full_summary_closed': return 'Full summary closed (back to claim cards)'
      case 'full_summary_sentence_clicked': return `${claim} clicked in the full summary`
      case 'change_source_opened':
        return `Changes tab: ${d.which === 'previous' ? "last year's" : "this year's"} ${d.item} shown: ${elementName[d.element_id] ?? d.element_id}`
      case 'claims_sorted': return d.sort_by === 'priority' ? 'Claims sorted by priority' : 'Claims sorted by claim number'
      case 'document_opened': return `Document ${d.doc_id} opened`
      case 'marked_correct': return `${claim} approved`
      case 'marked_incorrect': return `${claim} rejected`
      case 'mark_cleared': return `Decision on ${claim} undone`
      case 'correction_edited': return `${claim} corrected to: “${d.corrected_text}”`
      case 'sign_off_clicked': return 'Sign off clicked'
      case 'signoff_blocked':
        if (d.unchecked_claim_ids) {
          return `Sign-off blocked: not every source opened for flagged ${d.unchecked_claim_ids.map((id) => claimNumber[id]).join(', ')}`
        }
        return `Sign-off blocked: ${(d.undecided_claim_ids ?? []).map((id) => claimNumber[id]).join(', ')} not decided`
      case 'approve_blocked': return `Approving ${claim} blocked: ${d.sources_opened} of ${d.sources_total} sources opened`
      case 'signoff_dialog_opened': return 'Sign-off window opened'
      case 'signoff_dialog_cancelled': return 'Sign-off window cancelled'
      case 'statement_confirmed': return 'Responsibility statement ticked'
      case 'statement_unconfirmed': return 'Responsibility statement unticked'
      case 'signoff_confirmed': return 'Sign-off confirmed: the reviewer accepted responsibility for the summary'
      case 'reject_opened': return 'Reject window opened'
      case 'reject_cancelled': return 'Reject window cancelled'
      case 'reject_submitted': return `Summary rejected with the reason: “${d.reason}”`
      case 'submission_saved': return d.status === 'sign_off' ? `Signed off (submission ${d.submission_id})` : `Rejection saved (submission ${d.submission_id})`
      case 'submission_failed': return `Submission failed: ${d.detail}`
      case 'audit_log_opened': return 'Audit log opened'
      case 'audit_log_closed': return 'Audit log closed'
      default: return entry.event
    }
  }

  // What the agent produced: how many claims had each status
  const statusCounts = {}
  for (const claim of claims) statusCounts[claim.cue.status] = (statusCounts[claim.cue.status] ?? 0) + 1

  // Which claims had at least one source shown
  const openedClaimIds = new Set((events ?? []).filter((e) => e.event === 'source_opened').map((e) => e.details?.claim_id))

  // The reviewer's decisions so far
  const counts = { correct: 0, incorrect: 0, undecided: 0 }
  for (const claim of claims) counts[judgements[claim.claim_id]?.status ?? 'undecided'] += 1

  // The last saved submission, if any
  const lastSubmission = (events ?? []).filter((e) => e.event === 'submission_saved').at(-1)

  return (
    // Dark backdrop over the whole page; Escape closes the window
    <div className="modal-backdrop" onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
      <div className="audit-window" role="dialog" aria-modal="true" aria-labelledby="audit-title">
        <div className="audit-window-bar">
          <button type="button" className="decision-button" autoFocus onClick={onClose}>
            ✕ Close
          </button>
        </div>

        <article className="markdown-body audit-record">
          <h1 id="audit-title">Audit record</h1>

          <table>
            <tbody>
              <tr><td><strong>Client</strong></td><td>{client}</td></tr>
              <tr><td><strong>Reviewer</strong></td><td>{participantId}</td></tr>
              <tr><td><strong>Set / condition</strong></td><td>{setId} / {condition}</td></tr>
              <tr><td><strong>Task opened</strong></td><td>{startTime ? startTime.toLocaleString() : '…'}</td></tr>
            </tbody>
          </table>

          <h2>1. What the AI agent produced</h2>
          <p>
            A draft summary of <strong>{claims.length} claims</strong>. The agent labelled them:{' '}
            {Object.entries(statusCounts).map(([status, count]) => `${status} ${count}`).join(' · ')}.
          </p>

          <h2>2. What the reviewer decided</h2>
          <p>
            <strong>Approved {counts.correct}</strong> · <strong>Rejected {counts.incorrect}</strong> ·{' '}
            <strong>Not decided {counts.undecided}</strong> · Sources shown for {openedClaimIds.size} of {claims.length} claims
          </p>
          <table>
            <thead>
              <tr><th>Claim</th><th>Agent status</th><th>Decision</th><th>Source shown</th><th>Corrected text</th></tr>
            </thead>
            <tbody>
              {claims.map((claim) => {
                const judgement = judgements[claim.claim_id]
                const corrected = judgement?.status === 'incorrect' ? judgement.correctedText.trim() : ''
                let decision = 'Not decided'
                if (judgement?.status === 'correct') decision = '✓ Approved'
                if (judgement?.status === 'incorrect') decision = '✕ Rejected'
                return (
                  <tr key={claim.claim_id}>
                    <td>{claim.order}</td>
                    <td>{claim.cue.status}</td>
                    <td>{decision}</td>
                    <td>{openedClaimIds.has(claim.claim_id) ? 'Yes' : 'No'}</td>
                    <td>{corrected && corrected !== claim.text ? corrected : ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          <h2>3. Sign-off</h2>
          {lastSubmission ? (
            <p>
              {lastSubmission.details.status === 'sign_off' ? '✓ Signed off' : '✕ Summary rejected'} by{' '}
              <strong>{participantId}</strong> at {elapsed(lastSubmission.client_time)} into the task. The reviewer,
              not the AI agent, is responsible for this decision.
            </p>
          ) : (
            <p>⚠ Not signed off yet. Nothing has been approved or sent.</p>
          )}

          <h2>4. Activity log</h2>
          {error && <p>Could not load the activity log: {error}</p>}
          {!error && !events && <p>Loading…</p>}
          {events && (
            <table>
              <thead>
                <tr><th>Time</th><th>What happened</th></tr>
              </thead>
              <tbody>
                {events.map((entry) => (
                  <tr key={entry.event_id}>
                    <td>{elapsed(entry.client_time)}</td>
                    <td>{describe(entry)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </article>
      </div>
    </div>
  )
}

export default AuditLog
