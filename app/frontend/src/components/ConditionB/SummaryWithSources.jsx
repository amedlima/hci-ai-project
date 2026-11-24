import 'github-markdown-css/github-markdown-light.css' // same GitHub look as the documents

// Condition B: the AI agent's summary where every sentence can be clicked to show its sources.
// paragraphs = [[{claim_id, text, sources: [{doc_id, element_id, section_ref, label}]}, ...], ...]
// It remembers nothing itself: TaskScreen tells it which sentence is selected,
// and it calls onSelectSentence(sentence) or onOpenSource(source) when something is clicked.
function SummaryWithSources({ status, paragraphs, selectedClaimId, onSelectSentence, onOpenSource }) {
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
                {/* A <span> acting as a button: a real <button> cannot wrap across lines like text.
                    role + tabIndex + onKeyDown make it work with the keyboard (Tab, then Enter or Space). */}
                <span
                  role="button"
                  tabIndex={0}
                  className={isSelected ? 'claim-sentence selected' : 'claim-sentence'}
                  aria-pressed={isSelected}
                  onClick={() => onSelectSentence(sentence)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault() // stop Space from scrolling the page
                      onSelectSentence(sentence)
                    }
                  }}
                >
                  {sentence.text}
                </span>

                {/* The source links appear right after the selected sentence */}
                {isSelected && (
                  <span className="source-links">
                    {sentence.sources.map((source) => (
                      <button
                        key={source.element_id}
                        type="button"
                        className="source-link"
                        onClick={() => onOpenSource(source)}
                      >
                        ↗ {source.section_ref} · {source.label}
                      </button>
                    ))}
                  </span>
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
