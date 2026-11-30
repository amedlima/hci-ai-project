import DocumentTabs from './DocumentTabs.jsx'
import DocumentView from './DocumentView.jsx'

// The right-hand column: document tabs on top, the selected document underneath.
// The tabs stay in place; only the document area scrolls.
// highlightedIds = the rows to highlight in yellow (B and C; empty otherwise).
// extraTab = { id, label, content } adds one more tab that shows content instead of a document
// (Condition C: the "Changes since last year" table). Optional; A and B do not pass it.
function DocumentPanel({ documents, activeDocId, onSelectDoc, highlightedIds = [], extraTab = null }) {
  const activeDoc = documents.find((doc) => doc.doc_id === activeDocId)
  const isExtraTabActive = extraTab !== null && activeDocId === extraTab.id

  return (
    <div className="document-panel">
      <DocumentTabs documents={documents} activeDocId={activeDocId} onSelect={onSelectDoc} extraTab={extraTab} />

      {/* key = doc_id: switching documents creates a fresh scroll area, so it starts at the top */}
      <div className="document-scroll" key={activeDocId} role="tabpanel">
        {isExtraTabActive && extraTab.content}
        {activeDoc && <DocumentView doc={activeDoc} highlightedIds={highlightedIds} />}
      </div>
    </div>
  )
}

export default DocumentPanel
