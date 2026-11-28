import StatusBadge from './StatusBadge.jsx'

// One claim of the AI summary as a card:
//   Claim 4   [⚠ Discrepancy]                Check first
//   Net profit after tax increased to £31,000 ...
//   [Not decided] / Approved / Rejected / Rejected · edited
// The decision itself is made in the middle column (ClaimDetail); the card only shows it.
// The whole card is one <button>, so it works with the mouse and the keyboard (Tab, then Enter).
// It remembers nothing itself: it is told if it is selected and how it was decided,
// and calls onSelect(claim) when clicked.
function ClaimCard({ claim, isSelected, judgement, onSelect }) {
  const status = judgement?.status ?? null
  const correction = status === 'incorrect' ? judgement.correctedText.trim() : ''
  const wasEdited = correction !== '' && correction !== claim.text

  let decision = { className: 'undecided', text: 'Not decided' }
  if (status === 'correct') decision = { className: 'approved', text: '✓ Approved' }
  if (status === 'incorrect') decision = { className: 'rejected', text: wasEdited ? '✕ Rejected · edited' : '✕ Rejected' }

  return (
    <li className={isSelected ? 'claim-card selected' : 'claim-card'}>
      <button type="button" className="claim-card-button" aria-pressed={isSelected} onClick={() => onSelect(claim)}>
        <span className="claim-card-header">
          <strong>Claim {claim.order}</strong>
          <StatusBadge status={claim.cue.status} />
          <span className="claim-card-hint">{claim.cue.check_hint}</span>
        </span>

        <span className="claim-card-text">{claim.text}</span>

        <span className={`claim-card-status ${decision.className}`}>{decision.text}</span>
      </button>
    </li>
  )
}

export default ClaimCard
