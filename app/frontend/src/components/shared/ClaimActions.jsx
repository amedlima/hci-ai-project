// The two buttons shown underneath the selected sentence in Conditions A and B:
//   "Mark as correct"   -> the sentence turns green
//   "Mark as incorrect" -> a text box appears with the sentence in it, so the participant can rewrite it
// Clicking the button that is already active again removes the mark (undo).
// It is a <span> (shown as a block by CSS) because it sits inside the summary's <p>, where a <div> is not allowed.
// It remembers nothing itself: TaskScreen holds the judgement and does the logging.
function ClaimActions({ sentence, judgement, onMarkCorrect, onMarkIncorrect, onChangeCorrection, onFinishCorrection }) {
  const status = judgement?.status ?? null
  const textareaId = `correction-${sentence.claim_id}`

  return (
    <span className="claim-actions" role="group" aria-label="Your judgement of this sentence">
      <span className="claim-action-buttons">
        <button
          type="button"
          className={status === 'correct' ? 'claim-action correct active' : 'claim-action correct'}
          aria-pressed={status === 'correct'}
          onClick={() => onMarkCorrect(sentence)}
        >
          ✓ Mark as correct
        </button>
        <button
          type="button"
          className={status === 'incorrect' ? 'claim-action incorrect active' : 'claim-action incorrect'}
          aria-pressed={status === 'incorrect'}
          onClick={() => onMarkIncorrect(sentence)}
        >
          ✕ Mark as incorrect
        </button>
      </span>

      {status === 'incorrect' && (
        <span className="claim-edit">
          <label htmlFor={textareaId}>Correct this sentence (optional):</label>
          <textarea
            id={textareaId}
            rows={3}
            autoFocus
            value={judgement.correctedText}
            onChange={(event) => onChangeCorrection(sentence, event.target.value)}
            onBlur={() => onFinishCorrection(sentence)}
          />
        </span>
      )}
    </span>
  )
}

export default ClaimActions
