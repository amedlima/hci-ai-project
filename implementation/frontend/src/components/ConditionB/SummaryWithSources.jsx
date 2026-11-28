import 'github-markdown-css/github-markdown-light.css' // same GitHub look as the documents
import ClaimActions from '../shared/ClaimActions.jsx'
import ClaimSentence from '../shared/ClaimSentence.jsx'

// Condition B: the AI agent's summary where every sentence can be clicked to show its sources.
// paragraphs = [[{claim_id, text, sources: [{doc_id, element_id, section_ref, label}]}, ...], ...]
// The selected sentence shows its source links, then the same "Mark as correct / incorrect"
// buttons as Condition A, so both conditions collect the same answers.
// It remembers nothing itself: TaskScreen tells it which sentence is selected and how each was judged,
// and it calls onSelectSentence(sentence), onOpenSource(source) or one of claimHandlers when something is clicked.
function SummaryWithSources({ status, paragraphs, selectedClaimId, judgements, onSelectSentence, onOpenSource, claimHandlers }) {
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

                {/* The source links appear right after the selected sentence */}
                {isSelected && (
                  <span className="source-links">
                    {sentence.sources.map((source) => (
                      <button
                        key={source.element_id}
                        type="button"
                        className="source-link"
                        onClick={() => onOpenSource(source, sentence.claim_id)}
                      >
                        ↗ {source.section_ref} · {source.label}
                      </button>
                    ))}
                  </span>
                )}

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

export default SummaryWithSources
