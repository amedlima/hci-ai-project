import StatusBadge from './StatusBadge.jsx'

// Condition C, middle column: the selected claim in full, the agent's cue and note, the sources it used,
// and the reviewer's decision:
//   "Approve"          -> the claim is judged correct
//   "Reject and edit"  -> the claim is judged incorrect; a text box opens with the claim in it to correct
//   "Undo"             -> removes the decision again
// It uses the same four handlers as the "Mark as correct / incorrect" buttons in A and B, so all three
// conditions save their answers in the same way (correct / incorrect + corrected text).
// Flagged claims (Uncertain / Discrepancy, mustOpenSources = true) show a tick box next to every source link,
// which is ticked once that link was clicked (openedElementIds). Approve is blocked until all are ticked;
// showApproveWarning = true after the reviewer tried anyway: a small "not allowed" popup appears under
// the Approve button (TaskScreen hides it again after a few seconds, or onCloseApproveWarning on ×).
// comparesWithLastYear = true when one of the claim's sources is in last year's document: a link then
// opens the "Changes since last year" tab (onOpenChanges). This comes from the agent's own sources, not
// from the answer keys, and such claims are a mix of correct and wrong ones, so it gives nothing away.
// It remembers nothing itself: TaskScreen holds the judgement, the clicked sources and does the logging.
function ClaimDetail({
  claim, total, judgement, mustOpenSources = false, openedElementIds = [], showApproveWarning = false,
  comparesWithLastYear = false, onOpenChanges,
  onCloseApproveWarning, onOpenSource, onMarkCorrect, onMarkIncorrect, onChangeCorrection, onFinishCorrection,
}) {
  const status = judgement?.status ?? null
  const textareaId = `correction-${claim.claim_id}`
  const openedCount = claim.sources.filter((source) => openedElementIds.includes(source.element_id)).length
  const isApproveBlocked = mustOpenSources && openedCount < claim.sources.length

  // Undo = click the active decision again (the handlers remove a decision that is clicked twice)
  function undo() {
    if (status === 'correct') onMarkCorrect(claim)
    if (status === 'incorrect') onMarkIncorrect(claim)
  }

  return (
    <article className="markdown-body summary-view claim-detail">
      <p className="claim-detail-position">Claim {claim.order} of {total}</p>
      <h2 className="claim-detail-text">{claim.text}</h2>

      <p className="claim-detail-cue">
        <StatusBadge status={claim.cue.status} />
        <strong>{claim.cue.confidence} confidence</strong>
      </p>

      <div className="claim-detail-note">
        <span className="claim-detail-label">Agent note</span>
        <p>{claim.cue.note}</p>
      </div>

      <h3>Sources used by the agent</h3>
      {mustOpenSources && (
        <p className="claim-sources-required">
          This claim is flagged: open every source before approving it ({openedCount} of {claim.sources.length} opened).
        </p>
      )}
      <ul className="claim-detail-sources">
        {claim.sources.map((source) => {
          const isOpened = openedElementIds.includes(source.element_id)
          return (
            <li key={source.element_id}>
              <button type="button" className="claim-detail-source" onClick={() => onOpenSource(source, claim.claim_id)}>
                {/* Flagged claims only: an empty box, ticked once this link was clicked.
                    The hidden text tells screen readers the same thing (not the icon alone, SR-02). */}
                {mustOpenSources && (
                  <span className={isOpened ? 'source-check opened' : 'source-check'}>
                    <span aria-hidden="true">{isOpened ? '✓' : ''}</span>
                    <span className="visually-hidden">{isOpened ? 'Opened: ' : 'Not opened yet: '}</span>
                  </span>
                )}
                <strong>{source.section_ref}</strong> {source.label}
                <span className="claim-detail-view">View ↗</span>
              </button>
            </li>
          )
        })}
      </ul>

      {comparesWithLastYear && (
        <button type="button" className="claim-compare-link" onClick={() => onOpenChanges(claim)}>
          <span aria-hidden="true">⇄ </span>
          This claim uses last year's record: compare with the changes made since last year
        </button>
      )}

      <h3>Your decision</h3>
      <div className="claim-decision-buttons" role="group" aria-label="Your decision on this claim">
        <button
          type="button"
          className={status === 'correct' ? 'claim-action correct active' : 'claim-action correct'}
          aria-pressed={status === 'correct'}
          onClick={() => onMarkCorrect(claim)}
        >
          ✓ Approve
        </button>
        <button
          type="button"
          className={status === 'incorrect' ? 'claim-action incorrect active' : 'claim-action incorrect'}
          aria-pressed={status === 'incorrect'}
          onClick={() => onMarkIncorrect(claim)}
        >
          ✕ Reject and edit
        </button>
        {status && (
          <button type="button" className="claim-undo" onClick={undo}>
            Undo
          </button>
        )}

        {/* Small popup under the Approve button after it was clicked too early.
            role="alert" makes screen readers read it out as soon as it appears. */}
        {showApproveWarning && isApproveBlocked && (
          <div className="approve-popup" role="alert">
            <span>
              <strong>✕ Not allowed.</strong> Open all {claim.sources.length} sources of this flagged claim before
              approving it ({openedCount} of {claim.sources.length} opened).
            </span>
            <button type="button" className="toast-close" aria-label="Close" onClick={onCloseApproveWarning}>
              ×
            </button>
          </div>
        )}
      </div>

      {status === 'incorrect' && (
        <div className="claim-edit">
          <label htmlFor={textareaId}>Corrected claim:</label>
          <textarea
            // key: a fresh text box for every claim, so typing never carries over to another claim
            key={claim.claim_id}
            id={textareaId}
            rows={4}
            autoFocus
            value={judgement.correctedText}
            onChange={(event) => onChangeCorrection(claim, event.target.value)}
            onBlur={() => onFinishCorrection(claim)}
          />
        </div>
      )}
    </article>
  )
}

export default ClaimDetail
