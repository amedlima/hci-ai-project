// A row of buttons in the top left corner, one per study condition (A, B, C).
// Like SetSelector, it remembers nothing itself: it is told which condition is active
// and calls onSelect(condition) when a button is clicked.
const CONDITIONS = [
  { id: 'A', label: 'Condition A' },
  { id: 'B', label: 'Condition B' },
  { id: 'C', label: 'Condition C' },
]

function ConditionSelector({ activeCondition, onSelect }) {
  return (
    <div className="condition-selector" role="group" aria-label="Study condition">
      {CONDITIONS.map((condition) => {
        const isActive = condition.id === activeCondition
        return (
          <button
            key={condition.id}
            type="button"
            aria-pressed={isActive}
            className={isActive ? 'condition-button active' : 'condition-button'}
            onClick={() => onSelect(condition.id)}
          >
            {isActive ? '✓ ' : ''}{condition.label}
          </button>
        )
      })}
    </div>
  )
}

export default ConditionSelector
