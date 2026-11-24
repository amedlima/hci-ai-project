// A row of tabs, one per client document in the set (D1, D2, D3, D4).
// It does not remember anything itself: it is told which tab is active,
// and calls onSelect(doc_id) when a tab is clicked.
function DocumentTabs({ documents, activeDocId, onSelect }) {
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
    </div>
  )
}

export default DocumentTabs
