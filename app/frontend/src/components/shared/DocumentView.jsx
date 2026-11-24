import 'github-markdown-css/github-markdown-light.css' // GitHub's own Markdown styles
import DocumentSection from './DocumentSection.jsx'

// One whole client document. The "markdown-body" class makes everything inside
// look like a Markdown file on GitHub.
// highlightedIds is passed on to every section (see DocumentSection).
function DocumentView({ doc, highlightedIds }) {
  return (
    <article className="markdown-body document-view">
      <h1>{doc.doc_id}: {doc.title}</h1>

      {/* Meta block (Lender, Client, Form date...) as a small table with bold labels */}
      <table>
        <tbody>
          {doc.meta.map((item) => (
            <tr key={item.label}>
              <td><strong>{item.label}</strong></td>
              <td>{item.value}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {doc.sections.map((section) => (
        <DocumentSection key={section.section_id} section={section} highlightedIds={highlightedIds} />
      ))}
    </article>
  )
}

export default DocumentView
