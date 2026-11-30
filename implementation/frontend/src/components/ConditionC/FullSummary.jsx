import 'github-markdown-css/github-markdown-light.css' // same GitHub look as the documents
import ClaimSentence from '../shared/ClaimSentence.jsx'

// Condition C: the whole summary as prose, with the reviewer's decisions applied, shown in the left
// column instead of the claim cards ("Full summary" button, bottom left).
// It lets the reviewer read the summary as one text, next to the "Changes since last year" tab,
// which is how something the summary leaves out can be noticed. It is read-only: decisions are still
// made in the middle column. Clicking a sentence selects that claim there.
//   approved  -> ✓ green           rejected  -> ✕ struck through, then the correction
//   undecided -> ○ grey, "not decided"
// paragraphIds = [[claim_id, ...], ...]; claims = the claim cards' data (text, order).
// It remembers nothing itself: TaskScreen holds the selection and the judgements.
function FullSummary({ status, paragraphIds, claims, judgements, selectedClaimId, onSelectClaim }) {
  const claimById = {}
  for (const claim of claims) claimById[claim.claim_id] = claim

  const counts = { correct: 0, incorrect: 0, undecided: 0 }
  for (const claim of claims) counts[judgements[claim.claim_id]?.status ?? 'undecided'] += 1

  return (
    <article className="markdown-body summary-view">
      <h1>AI agent's summary</h1>
      <p className="summary-status">⚠ {status}</p>

      <h2 className="full-summary-title">Your current version</h2>
      <p className="full-summary-counts">
        ✓ {counts.correct} approved · ✕ {counts.incorrect} rejected · ○ {counts.undecided} not decided
      </p>
      <p className="full-summary-help">
        Read the summary as a whole and compare it with the “Changes since last year” tab. Click a sentence
        to review that claim.
      </p>

      {paragraphIds.map((ids, index) => (
        <p key={index}>
          {ids.map((claimId) => {
            const claim = claimById[claimId]
            const judgement = judgements[claimId]
            return (
              <span key={claimId} className={judgement ? 'full-summary-sentence' : 'full-summary-sentence undecided'}>
                {/* The claim number, so the sentence can be matched to its card */}
                <sup className="full-summary-number">{claim.order}</sup>
                {!judgement && (
                  <span className="full-summary-undecided" aria-label="Not decided">○ </span>
                )}
                <ClaimSentence
                  sentence={claim}
                  isSelected={claimId === selectedClaimId}
                  judgement={judgement}
                  onSelect={onSelectClaim}
                />{' '}
              </span>
            )
          })}
        </p>
      ))}
    </article>
  )
}

export default FullSummary
