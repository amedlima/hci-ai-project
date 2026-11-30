import { useEffect, useState } from 'react'
import { API_BASE } from '../../api.js'

// The two final-decision buttons in the lower right corner: Sign off and Reject.
// Reject opens a small window where the reviewer must write a reason.
// Both send a submission to the backend, which appends it to backend/data/submissions.json.
// claims = one { claim_id, judgement, corrected_text } per sentence, sent with every submission.
// undecidedClaims = Condition C's claims without a decision yet. While it is not empty, Sign off is
// blocked with a message (the sign-off gate, SR-01). A and B always pass an empty list.
// In Condition C, Sign off then opens a window with the responsibility statement (UR-07): the reviewer
// must tick the box to confirm it before the sign-off is sent. A and B send the sign-off straight away.
// onLog(event, details) logs to audit_log.json (TaskScreen adds the participant, set and condition).

// The statement from study-materials/C_experiment_preparation/condition_c_workflow_and_audit.md
const RESPONSIBILITY_STATEMENT =
  "I have reviewed the AI agent's draft summary against the client documents. " +
  'I have approved, corrected or rejected each statement. ' +
  'I understand that I, not the AI agent, am responsible for the summary I approve.'

// uncheckedClaims = Condition C's flagged claims (Uncertain / Discrepancy) whose source links have not all
// been clicked. Sign off is blocked while it is not empty either (SR-01). A and B always pass an empty list.
function FinalDecision({ participantId, setId, condition, claims, undecidedClaims = [], uncheckedClaims = [], onLog }) {
  const [isRejectOpen, setIsRejectOpen] = useState(false) // is the reject window showing?
  const [reason, setReason] = useState('')                // what the reviewer has typed so far
  const [isSignOffOpen, setIsSignOffOpen] = useState(false) // Condition C: is the sign-off window showing?
  const [hasConfirmed, setHasConfirmed] = useState(false)   // Condition C: is the statement's box ticked?
  const [notice, setNotice] = useState(null)              // the small popup: { kind: 'success' | 'error', text }
  const [isSending, setIsSending] = useState(false)       // true while waiting for the backend

  // Hide the popup by itself after 3 seconds (errors after 6, as they take longer to read).
  // Clicking a button again restarts the timer.
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), notice.kind === 'error' ? 6000 : 3000)
    return () => clearTimeout(timer) // cancel the old timer if a new popup replaces this one
  }, [notice])

  // Sends one submission to the backend. Returns true if it was saved.
  async function sendSubmission(status, message) {
    setIsSending(true)
    try {
      const response = await fetch(`${API_BASE}/api/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participant_id: participantId, set_id: setId, condition, status, message, claims }),
      })
      const json = await response.json()
      if (!response.ok) {
        // FastAPI's 422 for a wrong body shape is a list of problems, not a sentence
        const detail = typeof json.detail === 'string' ? json.detail : 'the data was not accepted'
        setNotice({ kind: 'error', text: `✕ Could not save: ${detail}` })
        onLog('submission_failed', { status, detail })
        return false
      }
      onLog('submission_saved', { status, submission_id: json.submission_id })
      setNotice({
        kind: 'success',
        text: status === 'sign_off' ? '✓ Sign-off submitted successfully.' : '✓ Rejection submitted successfully.',
      })
      return true
    } catch {
      setNotice({ kind: 'error', text: '✕ Could not reach the backend. Is it running on port 8000?' })
      onLog('submission_failed', { status, detail: 'backend unreachable' })
      return false
    } finally {
      setIsSending(false)
    }
  }

  function handleSignOff() {
    onLog('sign_off_clicked')

    // Condition C sign-off gate: every claim must be approved or rejected first
    if (undecidedClaims.length > 0) {
      const numbers = undecidedClaims.map((claim) => claim.order).join(', ')
      const count = undecidedClaims.length === 1 ? '1 claim has' : `${undecidedClaims.length} claims have`
      setNotice({
        kind: 'error',
        text: `✕ You cannot sign off yet: ${count} no decision (claim ${numbers}). Approve or reject every claim first.`,
      })
      onLog('signoff_blocked', { undecided_claim_ids: undecidedClaims.map((claim) => claim.claim_id) })
      return
    }

    // Condition C: every source of every flagged claim must have been opened
    if (uncheckedClaims.length > 0) {
      const numbers = uncheckedClaims.map((claim) => claim.order).join(', ')
      const count = uncheckedClaims.length === 1 ? '1 flagged claim has' : `${uncheckedClaims.length} flagged claims have`
      setNotice({
        kind: 'error',
        text: `✕ You cannot sign off yet: ${count} sources you have not opened (claim ${numbers}). Open every source of a flagged claim first.`,
      })
      onLog('signoff_blocked', { unchecked_claim_ids: uncheckedClaims.map((claim) => claim.claim_id) })
      return
    }

    // Condition C: every claim is decided, so ask for the responsibility statement first
    if (condition === 'C') {
      setHasConfirmed(false) // the box starts unticked every time the window opens
      setIsSignOffOpen(true)
      onLog('signoff_dialog_opened')
      return
    }

    sendSubmission('sign_off', null)
  }

  function closeSignOff() {
    setIsSignOffOpen(false)
    onLog('signoff_dialog_cancelled')
  }

  // Ticking or unticking the box is logged too, so the analysis can see it was a deliberate step
  function toggleConfirmed(event) {
    setHasConfirmed(event.target.checked)
    onLog(event.target.checked ? 'statement_confirmed' : 'statement_unconfirmed')
  }

  async function handleSignOffSubmit(event) {
    event.preventDefault() // stop the browser from reloading the page on form submit
    if (!hasConfirmed) return // the button is disabled, but Enter could still submit the form
    onLog('signoff_confirmed', { statement: RESPONSIBILITY_STATEMENT })
    const saved = await sendSubmission('sign_off', null)
    if (saved) setIsSignOffOpen(false) // on failure keep the window open so the reviewer can try again
  }

  function openReject() {
    setReason('')
    setIsRejectOpen(true)
    onLog('reject_opened')
  }

  function closeReject() {
    setIsRejectOpen(false)
    onLog('reject_cancelled')
  }

  async function handleRejectSubmit(event) {
    event.preventDefault() // stop the browser from reloading the page on form submit
    onLog('reject_submitted', { reason: reason.trim() })
    const saved = await sendSubmission('reject', reason.trim())
    if (saved) setIsRejectOpen(false) // on failure keep the window open so the reason is not lost
  }

  const reasonIsEmpty = reason.trim() === ''

  return (
    <>
      <div className="final-decision">
        <button type="button" className="decision-button reject" onClick={openReject} disabled={isSending}>
          ✕ Reject
        </button>
        <button type="button" className="decision-button sign-off" onClick={handleSignOff} disabled={isSending}>
          ✓ Sign off
        </button>
      </div>

      {notice && (
        // Small popup above the buttons, bottom right
        <div className={`toast ${notice.kind}`} role="status">
          <span>{notice.text}</span>
          <button type="button" className="toast-close" aria-label="Close" onClick={() => setNotice(null)}>
            ×
          </button>
        </div>
      )}

      {isRejectOpen && (
        // Dark backdrop covering the page, with the window in the middle
        <div className="modal-backdrop">
          <form
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-title"
            onSubmit={handleRejectSubmit}
            onKeyDown={(event) => { if (event.key === 'Escape') closeReject() }}
          >
            <h2 id="reject-title">Reject the AI agent's summary</h2>
            <label htmlFor="reject-reason">Why are you rejecting this summary?</label>
            <textarea
              id="reject-reason"
              rows={6}
              autoFocus
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Describe what is wrong or missing in the summary."
            />
            <div className="modal-actions">
              <button type="button" className="decision-button" onClick={closeReject}>
                Cancel
              </button>
              <button type="submit" className="decision-button reject" disabled={reasonIsEmpty || isSending}>
                ✕ Submit Rejection
              </button>
            </div>
          </form>
        </div>
      )}

      {isSignOffOpen && (
        // Condition C: the same kind of window as Reject, with the responsibility statement
        <div className="modal-backdrop">
          <form
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="signoff-title"
            aria-describedby="signoff-statement"
            onSubmit={handleSignOffSubmit}
            onKeyDown={(event) => { if (event.key === 'Escape') closeSignOff() }}
          >
            <h2 id="signoff-title">Sign off the summary</h2>
            <blockquote id="signoff-statement" className="signoff-statement">
              {RESPONSIBILITY_STATEMENT}
            </blockquote>

            {/* The <label> wraps the box, so clicking the text ticks it too */}
            <label className="signoff-confirm">
              <input type="checkbox" autoFocus checked={hasConfirmed} onChange={toggleConfirmed} />
              I confirm the statement above.
            </label>

            <div className="modal-actions">
              <button type="button" className="decision-button" onClick={closeSignOff}>
                Cancel
              </button>
              <button type="submit" className="decision-button sign-off" disabled={!hasConfirmed || isSending}>
                ✓ Confirm sign-off
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}

export default FinalDecision
