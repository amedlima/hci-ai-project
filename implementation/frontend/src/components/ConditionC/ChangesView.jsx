import 'github-markdown-css/github-markdown-light.css' // same GitHub look as the documents

// Condition C: the "Changes since last year" tab (UR-06).
// A table of last year's and this year's value of each item, taken from the client documents
// (year_on_year in the set JSON), NOT from the AI summary. So it also shows changes the agent left out.
// changes = [{ item, previous, current, changed, previous_source: {doc_id, element_id}, current_source }, ...]
// Every value is a button: clicking it opens the document row it was taken from, highlighted.
// It remembers nothing itself: it calls onOpenChangeSource(change, 'previous' | 'current') when a value is clicked.
function ChangesView({ changes, onOpenChangeSource }) {
  const changedCount = changes.filter((change) => change.changed).length

  // One clickable value: the text, then where it comes from (e.g. "D3 ↗")
  function valueButton(change, which) {
    const source = which === 'previous' ? change.previous_source : change.current_source
    const year = which === 'previous' ? 'last year' : 'this year'
    return (
      <button
        type="button"
        className="change-value"
        onClick={() => onOpenChangeSource(change, which)}
        aria-label={`${change.item}, ${year}: ${change[which]}. Open in ${source.doc_id}`}
      >
        <span>{change[which]}</span>
        <span className="change-value-source" aria-hidden="true">{source.doc_id} ↗</span>
      </button>
    )
  }

  return (
    <article className="markdown-body document-view">
      <h1>Changes since last year</h1>
      <p className="changes-intro">
        Built from the client documents, not from the AI agent's summary: last year's credit review
        compared with this year's documents. Click a value to see it in its document.
      </p>
      {/* How to use the table (the one sentence per screen that explains its controls). It says "may":
          it must never tell the reviewer that something IS missing. */}
      <p className="changes-guidance">
        <strong>Compare this list with what the summary says about last year.</strong> The summary may
        leave out an important change. If it does, reject and edit the claim that should mention it.
        Use the “Full summary” button to read the summary next to this list.
      </p>
      <p className="changes-count">
        <strong>{changedCount} of {changes.length}</strong> items changed since last year.
      </p>

      <table className="changes-table">
        <thead>
          <tr>
            <th>Item</th>
            <th>Last year</th>
            <th>This year</th>
            <th>Change</th>
          </tr>
        </thead>
        <tbody>
          {changes.map((change) => (
            <tr key={change.item}>
              <td><strong>{change.item}</strong></td>
              <td>{valueButton(change, 'previous')}</td>
              <td>{valueButton(change, 'current')}</td>
              <td>
                {/* Icon + text, never colour alone (SR-02) */}
                {change.changed ? (
                  <span className="change-badge changed"><span aria-hidden="true">⚠ </span>Changed</span>
                ) : (
                  <span className="change-badge unchanged"><span aria-hidden="true">— </span>No change</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  )
}

export default ChangesView
