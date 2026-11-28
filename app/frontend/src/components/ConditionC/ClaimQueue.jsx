import 'github-markdown-css/github-markdown-light.css' // same GitHub look as the documents
import ClaimCard from './ClaimCard.jsx'

// Condition C: the AI agent's summary as a list of claim cards, in summary order.
// claims = [{claim_id, order, text, sources, cue: {status, confidence, note, check_hint}}, ...]
// judgements = { claim_id: { status, correctedText } }, so each card can show its decision.
// It remembers nothing itself: TaskScreen tells it which claim is selected,
// and it calls onSelectClaim(claim) when a card is clicked.
function ClaimQueue({ status, claims, selectedClaimId, judgements, onSelectClaim }) {
  return (
    <article className="markdown-body summary-view">
      <h1>AI agent's summary</h1>
      <p className="summary-status">⚠ {status}</p>
      <h2 className="claim-queue-title">Claims ({claims.length})</h2>

      <ol className="claim-queue">
        {claims.map((claim) => (
          <ClaimCard
            key={claim.claim_id}
            claim={claim}
            isSelected={claim.claim_id === selectedClaimId}
            judgement={judgements[claim.claim_id]}
            onSelect={onSelectClaim}
          />
        ))}
      </ol>
    </article>
  )
}

export default ClaimQueue
