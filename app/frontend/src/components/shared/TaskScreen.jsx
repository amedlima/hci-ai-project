import { useEffect, useState } from 'react'
import { API_BASE, logEvent } from '../../api.js'
import ConditionSelector from './ConditionSelector.jsx'
import DocumentPanel from './DocumentPanel.jsx'
import FinalDecision from './FinalDecision.jsx'
import SetSelector from './SetSelector.jsx'
import SummaryProse from '../ConditionA/SummaryProse.jsx'
import SummaryWithSources from '../ConditionB/SummaryWithSources.jsx'
import AuditLog from '../ConditionC/AuditLog.jsx'
import ClaimDetail from '../ConditionC/ClaimDetail.jsx'
import ClaimQueue from '../ConditionC/ClaimQueue.jsx'

// Loads one set for one condition from the backend and shows it:
// the AI summary on the left; the set buttons, document tabs and document on the right.
// It also remembers what the participant does (selected sentence, correct/incorrect marks, corrections)
// and logs every interaction to audit_log.json through logEvent.
// sets + onSelectSet and onSelectCondition come from App, which remembers the chosen set and condition.
function TaskScreen({ participantId, condition, onSelectCondition, setId, sets, onSelectSet }) {
  const [data, setData] = useState(null)   // the API response, null until it arrives
  const [error, setError] = useState(null) // an error message, if loading fails
  const [activeDocId, setActiveDocId] = useState(null) // which document tab is open (null = first one)
  const [selectedClaimId, setSelectedClaimId] = useState(null) // the clicked sentence, or null
  const [judgements, setJudgements] = useState({}) // { claim_id: { status: 'correct'|'incorrect', correctedText, loggedText } }
  const [scrollTarget, setScrollTarget] = useState(null) // B and C: { elementId, count } of the row to scroll to
  const [isAuditOpen, setIsAuditOpen] = useState(false) // Condition C: is the audit log window showing?

  useEffect(() => {
    let ignore = false // set to true if this request becomes outdated (see the return below)

    async function loadTask() {
      try {
        const response = await fetch(`${API_BASE}/api/sets/${setId}/condition/${condition}`)
        const json = await response.json()
        if (ignore) return
        if (response.ok) {
          setData(json)
          // Logged here (not earlier) so StrictMode's second run does not log it twice
          const where = { participant_id: participantId, set_id: setId, condition }
          logEvent({ ...where, event: 'task_opened' })

          // Condition C: start with the first claim card selected and its first source shown.
          // Logged as automatic, so the analysis can tell it apart from the participant's own clicks.
          if (condition === 'C' && json.claims.length > 0) {
            const first = json.claims[0]
            setSelectedClaimId(first.claim_id)
            logEvent({ ...where, event: 'sentence_selected', details: { claim_id: first.claim_id, automatic: true } })
            const source = first.sources[0]
            if (source) {
              setActiveDocId(source.doc_id)
              setScrollTarget({ elementId: source.element_id, count: 1 })
              logEvent({
                ...where,
                event: 'source_opened',
                details: { claim_id: first.claim_id, doc_id: source.doc_id, element_id: source.element_id, automatic: true },
              })
            }
          }
        } else {
          setError(json.detail) // FastAPI puts its error message in "detail"
        }
      } catch {
        if (!ignore) setError('Could not reach the backend. Is it running on port 8000?')
      }
    }

    loadTask()
    return () => { ignore = true } // React calls this before running the effect again
  }, [participantId, setId, condition]) // run again only if one of these changes

  // After a source is opened, scroll the document so that row is in the middle of the view.
  // This runs after React has drawn the new document, so the row exists by then.
  // count changes on every click, so clicking the same source twice scrolls again.
  useEffect(() => {
    if (!scrollTarget) return
    document.getElementById(scrollTarget.elementId)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [scrollTarget])

  // Logs one interaction, adding who did it and in which task
  function log(event, details = {}) {
    logEvent({ participant_id: participantId, set_id: setId, condition, event, details })
  }

  // Condition C: the "Audit log" button in the bottom left corner, and the window's Close button
  function openAuditLog() {
    setIsAuditOpen(true)
    log('audit_log_opened')
  }

  function closeAuditLog() {
    setIsAuditOpen(false)
    log('audit_log_closed')
  }

  // A document tab was clicked
  function selectDoc(docId) {
    setActiveDocId(docId)
    log('document_opened', { doc_id: docId })
  }

  // Condition B: open the document a source is in, and scroll to its row.
  // automatic = true when it was opened by clicking the sentence, false when a source link was clicked.
  function openSource(source, claimId, automatic = false) {
    setActiveDocId(source.doc_id)
    setScrollTarget((previous) => ({ elementId: source.element_id, count: (previous?.count ?? 0) + 1 }))
    log('source_opened', { claim_id: claimId, doc_id: source.doc_id, element_id: source.element_id, automatic })
  }

  // Clicking a sentence selects it (B and C: and opens its first source); clicking it again unselects it.
  // In C a claim card always stays selected, so the middle column is never empty.
  function selectSentence(sentence) {
    if (selectedClaimId === sentence.claim_id) {
      if (condition === 'C') return
      setSelectedClaimId(null)
      log('sentence_deselected', { claim_id: sentence.claim_id })
      return
    }
    setSelectedClaimId(sentence.claim_id)
    log('sentence_selected', { claim_id: sentence.claim_id })
    if (sentence.sources?.length > 0) openSource(sentence.sources[0], sentence.claim_id, true)
  }

  // Sets (or removes, if judgement is null) the judgement of one sentence. Always builds a NEW object.
  function setJudgement(claimId, judgement) {
    setJudgements((previous) => {
      const next = { ...previous }
      if (judgement) next[claimId] = judgement
      else delete next[claimId]
      return next
    })
  }

  // "Mark as correct": turns the sentence green. Clicking it again removes the mark.
  function markCorrect(sentence) {
    const previous = judgements[sentence.claim_id]?.status ?? null
    if (previous === 'correct') {
      setJudgement(sentence.claim_id, null)
      log('mark_cleared', { claim_id: sentence.claim_id, previous })
      return
    }
    setJudgement(sentence.claim_id, { status: 'correct', correctedText: '', loggedText: '' })
    log('marked_correct', { claim_id: sentence.claim_id, previous })
  }

  // "Mark as incorrect": opens a text box with the sentence in it. Clicking it again removes the mark.
  function markIncorrect(sentence) {
    const previous = judgements[sentence.claim_id]?.status ?? null
    if (previous === 'incorrect') {
      setJudgement(sentence.claim_id, null)
      log('mark_cleared', { claim_id: sentence.claim_id, previous })
      return
    }
    setJudgement(sentence.claim_id, { status: 'incorrect', correctedText: sentence.text, loggedText: sentence.text })
    log('marked_incorrect', { claim_id: sentence.claim_id, previous })
  }

  // Typing in the correction box: only updates the text (logging every key press would flood the log)
  function changeCorrection(sentence, text) {
    setJudgement(sentence.claim_id, { ...judgements[sentence.claim_id], correctedText: text })
  }

  // Leaving the correction box: log the new text, but only if it changed since it was last logged
  function finishCorrection(sentence) {
    const judgement = judgements[sentence.claim_id]
    if (!judgement || judgement.correctedText === judgement.loggedText) return
    setJudgement(sentence.claim_id, { ...judgement, loggedText: judgement.correctedText })
    log('correction_edited', { claim_id: sentence.claim_id, corrected_text: judgement.correctedText })
  }

  if (error) return <p>Could not load the task: {error}</p>
  if (!data) return <p>Loading…</p>

  // Until a tab has been clicked, show the first document
  const shownDocId = activeDocId ?? data.documents[0].doc_id

  // Every sentence (claim) of the summary in order, and the one that is selected.
  // A and B get them as paragraphs of prose; C gets them as a flat list of claim cards.
  const allSentences = condition === 'C' ? data.claims : data.summary.paragraphs.flat()
  const selectedSentence = allSentences.find((sentence) => sentence.claim_id === selectedClaimId)

  // The rows to highlight in yellow: every source of the selected sentence (only B has sources)
  const highlightedIds = selectedSentence?.sources?.map((source) => source.element_id) ?? []

  // What is sent with the final decision: one entry per sentence, unmarked ones as null
  const claimsForSubmission = allSentences.map((sentence) => {
    const judgement = judgements[sentence.claim_id]
    return {
      claim_id: sentence.claim_id,
      judgement: judgement?.status ?? null,
      corrected_text: judgement?.status === 'incorrect' ? judgement.correctedText : null,
    }
  })

  // Condition C sign-off gate: the claims without a decision yet (always empty in A and B,
  // so sign-off is never blocked there)
  const undecidedClaims = condition === 'C' ? data.claims.filter((claim) => !judgements[claim.claim_id]) : []

  // The same four callbacks for the buttons under the selected sentence, in A and B
  const claimHandlers = {
    onMarkCorrect: markCorrect,
    onMarkIncorrect: markIncorrect,
    onChangeCorrection: changeCorrection,
    onFinishCorrection: finishCorrection,
  }

  return (
    // C has three columns (claim cards | selected claim | documents); A and B have two
    <main className={condition === 'C' ? 'task-screen three-columns' : 'task-screen'}>
      <section className="task-column">
        <div className="task-toolbar">
          <ConditionSelector activeCondition={condition} onSelect={onSelectCondition} />
          <span className="participant-badge">Participant: <strong>{participantId}</strong></span>
        </div>
        {condition === 'A' && (
          <SummaryProse
            status={data.summary.status}
            paragraphs={data.summary.paragraphs}
            selectedClaimId={selectedClaimId}
            judgements={judgements}
            onSelectSentence={selectSentence}
            claimHandlers={claimHandlers}
          />
        )}
        {condition === 'B' && (
          <SummaryWithSources
            status={data.summary.status}
            paragraphs={data.summary.paragraphs}
            selectedClaimId={selectedClaimId}
            judgements={judgements}
            onSelectSentence={selectSentence}
            onOpenSource={openSource}
            claimHandlers={claimHandlers}
          />
        )}
        {condition === 'C' && (
          <ClaimQueue
            status={data.summary.status}
            claims={data.claims}
            selectedClaimId={selectedClaimId}
            judgements={judgements}
            onSelectClaim={selectSentence}
          />
        )}
      </section>

      {/* Condition C only: the middle column with the selected claim and the Approve / Reject and edit buttons */}
      {condition === 'C' && (
        <section className="task-column">
          {selectedSentence ? (
            <ClaimDetail
              claim={selectedSentence}
              total={data.claims.length}
              judgement={judgements[selectedSentence.claim_id]}
              onOpenSource={openSource}
              {...claimHandlers}
            />
          ) : (
            <p className="claim-detail-empty">Select a claim card to review it.</p>
          )}
        </section>
      )}

      <section className="task-column document-column">
        <SetSelector sets={sets} activeSetId={setId} onSelect={onSelectSet} />
        <DocumentPanel
          documents={data.documents}
          activeDocId={shownDocId}
          onSelectDoc={selectDoc}
          highlightedIds={highlightedIds}
        />
        <FinalDecision
          participantId={participantId}
          setId={setId}
          condition={condition}
          claims={claimsForSubmission}
          undecidedClaims={undecidedClaims}
          onLog={log}
        />
      </section>

      {/* Condition C only: the audit log button (bottom left corner) and its window */}
      {condition === 'C' && (
        <button type="button" className="decision-button audit-log-button" onClick={openAuditLog}>
          ☰ Audit log
        </button>
      )}
      {condition === 'C' && isAuditOpen && (
        <AuditLog
          participantId={participantId}
          setId={setId}
          condition={condition}
          client={data.client}
          claims={data.claims}
          judgements={judgements}
          documents={data.documents}
          onClose={closeAuditLog}
        />
      )}
    </main>
  )
}

export default TaskScreen
