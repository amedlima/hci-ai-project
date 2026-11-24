// A row of buttons, one per client set (Practice, Set 1, Set 2, Set 3).
// Like DocumentTabs, it remembers nothing itself: it is told which set is active
// and calls onSelect(set_id) when a button is clicked.
function SetSelector({ sets, activeSetId, onSelect }) {
  return (
    <div className="set-selector" role="group" aria-label="Client file">
      {sets.map((set) => {
        const isActive = set.set_id === activeSetId
        return (
          <button
            key={set.set_id}
            type="button"
            aria-pressed={isActive}
            className={isActive ? 'set-button active' : 'set-button'}
            onClick={() => onSelect(set.set_id)}
          >
            <span className="set-label">{isActive ? '✓ ' : ''}{set.label}</span>
            <span className="set-client">{set.client}</span>
          </button>
        )
      })}
    </div>
  )
}

export default SetSelector
