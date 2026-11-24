import { useEffect, useState } from 'react'
import { API_BASE } from '../../api.js'
import ConditionSelector from './ConditionSelector.jsx'
import DocumentPanel from './DocumentPanel.jsx'
import FinalDecision from './FinalDecision.jsx'
import SetSelector from './SetSelector.jsx'
import SummaryProse from '../ConditionA/SummaryProse.jsx'
import SummaryWithSources from '../ConditionB/SummaryWithSources.jsx'

// Loads one set for one condition from the backend and shows it:
// the AI summary on the left; the set buttons, document tabs and document on the right.
// sets + onSelectSet and onSelectCondition come from App, which remembers the chosen set and condition.
function TaskScreen({ condition, onSelectCondition, setId, sets, onSelectSet }) {
  const [data, setData] = useState(null)   // the API response, null until it arrives
  const [error, setError] = useState(null) // an error message, if loading fails
  const [activeDocId, setActiveDocId] = useState(null) // which document tab is open (null = first one)
  const [selectedSentence, setSelectedSentence] = useState(null) // Condition B: the clicked sentence, or null
  const [scrollTarget, setScrollTarget] = useState(null) // Condition B: { elementId, count } of the row to scroll to

  useEffect(() => {
    let ignore = false // set to true if this request becomes outdated (see the return below)

    async function loadTask() {
      try {
        const response = await fetch(`${API_BASE}/api/sets/${setId}/condition/${condition}`)
        const json = await response.json()
        if (ignore) return
        if (response.ok) {
          setData(json)
        } else {
          setError(json.detail) // FastAPI puts its error message in "detail"
        }
      } catch {
        if (!ignore) setError('Could not reach the backend. Is it running on port 8000?')
      }
    }

    loadTask()
    return () => { ignore = true } // React calls this before running the effect again
  }, [setId, condition]) // run again only if the set or condition changes

  // After a source is opened, scroll the document so that row is in the middle of the view.
  // This runs after React has drawn the new document, so the row exists by then.
  // count changes on every click, so clicking the same source twice scrolls again.
  useEffect(() => {
    if (!scrollTarget) return
    document.getElementById(scrollTarget.elementId)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [scrollTarget])

  // Condition B: open the document a source is in, and scroll to its row
  function openSource(source) {
    setActiveDocId(source.doc_id)
    setScrollTarget((previous) => ({ elementId: source.element_id, count: (previous?.count ?? 0) + 1 }))
  }

  // Condition B: clicking a sentence selects it and opens its first source; clicking it again unselects it
  function selectSentence(sentence) {
    if (selectedSentence?.claim_id === sentence.claim_id) {
      setSelectedSentence(null)
      return
    }
    setSelectedSentence(sentence)
    openSource(sentence.sources[0])
  }

  if (error) return <p>Could not load the task: {error}</p>
  if (!data) return <p>Loading…</p>

  // Until a tab has been clicked, show the first document
  const shownDocId = activeDocId ?? data.documents[0].doc_id

  // The rows to highlight in yellow: every source of the selected sentence
  const highlightedIds = selectedSentence ? selectedSentence.sources.map((source) => source.element_id) : []

  return (
    <main className="task-screen">
      <section className="task-column">
        <ConditionSelector activeCondition={condition} onSelect={onSelectCondition} />
        {condition === 'A' && (
          <SummaryProse status={data.summary.status} paragraphs={data.summary.paragraphs} />
        )}
        {condition === 'B' && (
          <SummaryWithSources
            status={data.summary.status}
            paragraphs={data.summary.paragraphs}
            selectedClaimId={selectedSentence?.claim_id}
            onSelectSentence={selectSentence}
            onOpenSource={openSource}
          />
        )}
      </section>

      <section className="task-column document-column">
        <SetSelector sets={sets} activeSetId={setId} onSelect={onSelectSet} />
        <DocumentPanel
          documents={data.documents}
          activeDocId={shownDocId}
          onSelectDoc={setActiveDocId}
          highlightedIds={highlightedIds}
        />
        <FinalDecision setId={setId} condition={condition} />
      </section>
    </main>
  )
}

export default TaskScreen
