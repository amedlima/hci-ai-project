import 'github-markdown-css/github-markdown-light.css' // same GitHub look as the documents

// Condition A: the AI agent's summary as plain prose.
// paragraphs = [[{claim_id, text}, ...], ...]  -> one <p> per paragraph, one <span> per sentence.
// Each sentence is its own <span> so it can be made clickable later.
function SummaryProse({ status, paragraphs }) {
  return (
    <article className="markdown-body summary-view">
      <h1>AI agent's summary</h1>
      <p className="summary-status">⚠ {status}</p>

      {paragraphs.map((sentences, index) => (
        <p key={index}>
          {sentences.map((sentence) => (
            <span key={sentence.claim_id} data-claim-id={sentence.claim_id}>
              {sentence.text}{' '}
            </span>
          ))}
        </p>
      ))}
    </article>
  )
}

export default SummaryProse
