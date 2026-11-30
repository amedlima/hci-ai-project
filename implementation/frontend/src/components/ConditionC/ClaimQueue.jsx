import 'github-markdown-css/github-markdown-light.css' // same GitHub look as the documents
import ClaimCard from './ClaimCard.jsx'

// Condition C: the AI agent's summary as a list of claim cards.
// claims = [{claim_id, order, text, sources, cue: {status, confidence, note, check_hint}}, ...]
// judgements = { claim_id: { status, correctedText } }, so each card can show its decision.
// sortBy = 'order' (claim 1 to 12, the default) or 'priority' (Discrepancy, then Uncertain, then Supported).
// It remembers nothing itself: TaskScreen tells it which claim is selected and how to sort,
// and it calls onSelectClaim(claim) when a card is clicked and onChangeSort(sortBy) when the selector changes.

// Lower number = shown first when sorting by priority
const PRIORITY = {
  Discrepancy: 0,
  Uncertain: 1,
  Supported: 2,
}

function sortClaims(claims, sortBy) {
  // [...claims] makes a copy: sort() changes the array it is called on, and the props must not be changed
  return [...claims].sort((a, b) => {
    if (sortBy === 'priority') {
      const difference = PRIORITY[a.cue.status] - PRIORITY[b.cue.status]
      if (difference !== 0) return difference
    }
    return a.order - b.order // claim number; also keeps claims with the same status in summary order
  })
}

function ClaimQueue({ status, claims, selectedClaimId, judgements, sortBy, onSelectClaim, onChangeSort }) {
  const sortedClaims = sortClaims(claims, sortBy)

  return (
    <article className="markdown-body summary-view">
      <h1>AI agent's summary</h1>
      <p className="summary-status">⚠ {status}</p>

      <div className="claim-queue-header">
        <h2 className="claim-queue-title">Claims ({claims.length})</h2>
        <label className="claim-sort">
          Sort by
          <select value={sortBy} onChange={(event) => onChangeSort(event.target.value)}>
            <option value="order">Claim number (1–{claims.length})</option>
            <option value="priority">Priority (Discrepancy, Uncertain, Supported)</option>
          </select>
        </label>
      </div>

      <ol className="claim-queue">
        {sortedClaims.map((claim) => (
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
