import StatusBadge from './StatusBadge.jsx'

// Condition C, middle column: the selected claim in full, the agent's cue and note, the sources it used,
// and the reviewer's decision:
//   "Approve"          -> the claim is judged correct
//   "Reject and edit"  -> the claim is judged incorrect; a text box opens with the claim in it to correct
//   "Undo"             -> removes the decision again
// It uses the same four handlers as the "Mark as correct / incorrect" buttons in A and B, so all three
// conditions save their answers in the same way (correct / incorrect + corrected text).
// It remembers nothing itself: TaskScreen holds the judgement and does the logging.
function ClaimDetail({ claim, total, judgement, onOpenSource, onMarkCorrect, onMarkIncorrect, onChangeCorrection, onFinishCorrection }) {
  const status = judgement?.status ?? null
  const textareaId = `correction-${claim.claim_id}`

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
      <ul className="claim-detail-sources">
        {claim.sources.map((source) => (
          <li key={source.element_id}>
            <button type="button" className="claim-detail-source" onClick={() => onOpenSource(source, claim.claim_id)}>
              <strong>{source.section_ref}</strong> {source.label}
              <span className="claim-detail-view">View ↗</span>
            </button>
          </li>
        ))}
      </ul>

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
