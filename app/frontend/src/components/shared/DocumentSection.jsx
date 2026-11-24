// One section of a client document, e.g. "D1 §1 · Business details".
// A section can have a table (columns + rows), paragraphs, or both.
// Every row and paragraph gets its element_id as an HTML id, so Condition B can scroll to it.
// highlightedIds = the element_ids to highlight in yellow (the sources of the selected sentence).
function DocumentSection({ section, highlightedIds }) {
  function highlightClass(elementId) {
    return highlightedIds.includes(elementId) ? 'source-highlight' : undefined
  }

  return (
    <section>
      <h2>{section.ref} · {section.heading}</h2>

      {section.rows.length > 0 && (
        <table>
          <thead>
            <tr>
              {section.columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {section.rows.map((row) => (
              <tr key={row.element_id} id={row.element_id} className={highlightClass(row.element_id)}>
                {row.cells.map((cell, index) => (
                  <td key={index}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {section.paragraphs.map((paragraph) => (
        <p key={paragraph.element_id} id={paragraph.element_id} className={highlightClass(paragraph.element_id)}>
          {paragraph.text}
        </p>
      ))}
    </section>
  )
}

export default DocumentSection
