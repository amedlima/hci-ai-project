// A row of tabs, one per client document in the set (D1, D2, D3, D4).
// extraTab = { id, label } adds one more tab at the end (Condition C: "Changes since last year"); optional.
// It does not remember anything itself: it is told which tab is active,
// and calls onSelect(id) when a tab is clicked (a doc_id, or extraTab.id).
function DocumentTabs({ documents, activeDocId, onSelect, extraTab = null }) {
  return (
    <div className="document-tabs" role="tablist" aria-label="Client documents">
      {documents.map((doc) => {
        const isActive = doc.doc_id === activeDocId
        return (
          <button
            key={doc.doc_id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={isActive ? 'document-tab active' : 'document-tab'}
            title={doc.title} // full title on hover, since long titles are cut short
            onClick={() => onSelect(doc.doc_id)}
          >
            <strong>{doc.doc_id}</strong> {doc.title}
          </button>
        )
      })}

      {extraTab && (
        <button
          type="button"
          role="tab"
          aria-selected={extraTab.id === activeDocId}
          className={extraTab.id === activeDocId ? 'document-tab changes-tab active' : 'document-tab changes-tab'}
          title={extraTab.label}
          onClick={() => onSelect(extraTab.id)}
        >
          <span aria-hidden="true">⇄ </span>
          <strong>{extraTab.label}</strong>
        </button>
      )}
    </div>
  )
}

export default DocumentTabs
