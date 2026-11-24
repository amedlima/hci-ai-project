import DocumentTabs from './DocumentTabs.jsx'
import DocumentView from './DocumentView.jsx'

// The right-hand column: document tabs on top, the selected document underneath.
// The tabs stay in place; only the document area scrolls.
// highlightedIds = the rows to highlight in yellow (only Condition B uses it; empty otherwise).
function DocumentPanel({ documents, activeDocId, onSelectDoc, highlightedIds = [] }) {
  const activeDoc = documents.find((doc) => doc.doc_id === activeDocId)

  return (
    <div className="document-panel">
      <DocumentTabs documents={documents} activeDocId={activeDocId} onSelect={onSelectDoc} />

      {/* key = doc_id: switching documents creates a fresh scroll area, so it starts at the top */}
      <div className="document-scroll" key={activeDocId} role="tabpanel">
        {activeDoc && <DocumentView doc={activeDoc} highlightedIds={highlightedIds} />}
      </div>
    </div>
  )
}

export default DocumentPanel
