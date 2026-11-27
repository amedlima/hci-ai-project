import 'github-markdown-css/github-markdown-light.css' // same GitHub look as the documents
import ClaimActions from '../shared/ClaimActions.jsx'
import ClaimSentence from '../shared/ClaimSentence.jsx'

// Condition A: the AI agent's summary as plain prose. No sources, no confidence.
// paragraphs = [[{claim_id, text}, ...], ...]  -> one <p> per paragraph, one clickable sentence per claim.
// Clicking a sentence selects it and shows the "Mark as correct / incorrect" buttons underneath.
// judgements = { claim_id: { status, correctedText } }; claimHandlers = the four ClaimActions callbacks.
// It remembers nothing itself: TaskScreen holds the selection and the judgements.
function SummaryProse({ status, paragraphs, selectedClaimId, judgements, onSelectSentence, claimHandlers }) {
  return (
    <article className="markdown-body summary-view">
      <h1>AI agent's summary</h1>
      <p className="summary-status">⚠ {status}</p>

      {paragraphs.map((sentences, index) => (
        <p key={index}>
          {sentences.map((sentence) => {
            const isSelected = sentence.claim_id === selectedClaimId
            return (
              <span key={sentence.claim_id}>
                <ClaimSentence
                  sentence={sentence}
                  isSelected={isSelected}
                  judgement={judgements[sentence.claim_id]}
                  onSelect={onSelectSentence}
                />
                {isSelected && (
                  <ClaimActions sentence={sentence} judgement={judgements[sentence.claim_id]} {...claimHandlers} />
                )}{' '}
              </span>
            )
          })}
        </p>
      ))}
    </article>
  )
}

export default SummaryProse
