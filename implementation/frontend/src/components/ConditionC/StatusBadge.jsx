// The agent's status for one claim, as a small badge.
// Icon + text label + border, never colour alone (SR-02):
//   ✓ Supported (green)   ? Uncertain (amber)   ⚠ Discrepancy (red)
const ICONS = {
  Supported: '✓',
  Uncertain: '?',
  Discrepancy: '⚠',
}

function StatusBadge({ status }) {
  return (
    <span className={`status-badge ${status.toLowerCase()}`}>
      <span aria-hidden="true">{ICONS[status]} </span>
      {status}
    </span>
  )
}

export default StatusBadge
