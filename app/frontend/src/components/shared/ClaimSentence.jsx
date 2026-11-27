// One clickable sentence (claim) of the AI summary, used in Conditions A and B.
// It shows how the participant has judged it so far, always with an icon and not colour alone (SR-02):
//   correct   -> green background + ✓
//   incorrect -> red strike-through + ✕, followed by the participant's correction (if they wrote one)
// It remembers nothing itself: TaskScreen tells it if it is selected and how it was judged.
function ClaimSentence({ sentence, isSelected, judgement, onSelect }) {
  const classNames = ['claim-sentence']
  if (isSelected) classNames.push('selected')
  if (judgement?.status === 'correct') classNames.push('judged-correct')
  if (judgement?.status === 'incorrect') classNames.push('judged-incorrect')

  const correction = judgement?.status === 'incorrect' ? judgement.correctedText.trim() : ''
  const showCorrection = correction !== '' && correction !== sentence.text

  return (
    <>
      {/* A <span> acting as a button: a real <button> cannot wrap across lines like text.
          role + tabIndex + onKeyDown make it work with the keyboard (Tab, then Enter or Space). */}
      <span
        role="button"
        tabIndex={0}
        className={classNames.join(' ')}
        aria-pressed={isSelected}
        onClick={() => onSelect(sentence)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault() // stop Space from scrolling the page
            onSelect(sentence)
          }
        }}
      >
        {judgement?.status === 'correct' && <span aria-label="Marked correct">✓ </span>}
        {judgement?.status === 'incorrect' && <span aria-label="Marked incorrect">✕ </span>}
        {sentence.text}
      </span>

      {showCorrection && (
        <span className="claim-correction">
          <span aria-hidden="true">→ </span>
          <span className="visually-hidden">Your correction: </span>
          {correction}
        </span>
      )}
    </>
  )
}

export default ClaimSentence
