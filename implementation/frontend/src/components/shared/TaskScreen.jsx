import { useEffect, useState } from 'react'
import { API_BASE, logEvent } from '../../api.js'
import ConditionSelector from './ConditionSelector.jsx'
import DocumentPanel from './DocumentPanel.jsx'
import FinalDecision from './FinalDecision.jsx'
import SetSelector from './SetSelector.jsx'
import SummaryProse from '../ConditionA/SummaryProse.jsx'
import SummaryWithSources from '../ConditionB/SummaryWithSources.jsx'
import AuditLog from '../ConditionC/AuditLog.jsx'
import ChangesView from '../ConditionC/ChangesView.jsx'
import FullSummary from '../ConditionC/FullSummary.jsx'
import ClaimDetail from '../ConditionC/ClaimDetail.jsx'
import ClaimQueue from '../ConditionC/ClaimQueue.jsx'

// Condition C: claims with these agent statuses are "flagged". Every one of their sources must be
// opened by the reviewer before the claim can be approved, and before the task can be signed off (SR-01).
const FLAGGED_STATUSES = ['Uncertain', 'Discrepancy']

// Condition C: the id of the "Changes since last year" tab, used in activeDocId like a doc_id
const CHANGES_TAB = 'changes'

function isFlagged(claim) {
  return FLAGGED_STATUSES.includes(claim.cue?.status)
}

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
  const [openedSources, setOpenedSources] = useState({}) // { claim_id: [element_id, ...] } source links the reviewer clicked
  // C: the "not allowed" popup after Approve was blocked: { claimId, attempt }, or null when hidden.
  // attempt goes up on every blocked click, so clicking again restarts the popup's timer.
  const [approveWarning, setApproveWarning] = useState(null)
  const [claimSort, setClaimSort] = useState('order') // C: claim cards sorted by 'order' (default) or 'priority'
  const [changeHighlightId, setChangeHighlightId] = useState(null) // C: the row opened from the changes tab, or null
  const [isFullSummaryOpen, setIsFullSummaryOpen] = useState(false) // C: left column shows the full summary instead of the cards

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

  // Hide the "not allowed" popup by itself after 4 seconds
  useEffect(() => {
    if (!approveWarning) return
    const timer = setTimeout(() => setApproveWarning(null), 4000)
    return () => clearTimeout(timer) // cancel the old timer if the popup is shown again
  }, [approveWarning])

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

  // Condition C: the "Full summary" / "Claim cards" button next to "Audit log" switches the left column
  function toggleFullSummary() {
    setIsFullSummaryOpen(!isFullSummaryOpen)
    log(isFullSummaryOpen ? 'full_summary_closed' : 'full_summary_opened')
  }

  // Condition C: a sentence in the full summary was clicked. It selects that claim in the middle column;
  // the full summary stays open, so the reviewer can keep reading.
  function selectFromFullSummary(claim) {
    log('full_summary_sentence_clicked', { claim_id: claim.claim_id })
    selectSentence(claim)
  }

  // Condition C: the "compare with the changes since last year" link under a claim's sources
  function openChangesFromClaim(claim) {
    setActiveDocId(CHANGES_TAB)
    log('changes_tab_opened', { from_claim_id: claim.claim_id })
  }

  // Condition C: the "Sort by" selector above the claim cards was changed
  function changeClaimSort(sortBy) {
    setClaimSort(sortBy)
    log('claims_sorted', { sort_by: sortBy })
  }

  // A document tab (or, in C, the "Changes since last year" tab) was clicked
  function selectDoc(docId) {
    setActiveDocId(docId)
    if (docId === CHANGES_TAB) log('changes_tab_opened')
    else log('document_opened', { doc_id: docId })
  }

  // Condition C: a value in the changes table was clicked. Open its document and highlight that row.
  // which = 'previous' (last year) or 'current' (this year).
  // This does NOT tick a claim's source box: those count only clicks on the claim's own source links.
  function openChangeSource(change, which) {
    const source = which === 'previous' ? change.previous_source : change.current_source
    setActiveDocId(source.doc_id)
    setChangeHighlightId(source.element_id)
    setScrollTarget((previous) => ({ elementId: source.element_id, count: (previous?.count ?? 0) + 1 }))
    log('change_source_opened', { item: change.item, which, doc_id: source.doc_id, element_id: source.element_id })
  }

  // Condition B: open the document a source is in, and scroll to its row.
  // automatic = true when it was opened by clicking the sentence, false when a source link was clicked.
  function openSource(source, claimId, automatic = false) {
    setActiveDocId(source.doc_id)
    setChangeHighlightId(null) // back to highlighting the claim's sources
    setScrollTarget((previous) => ({ elementId: source.element_id, count: (previous?.count ?? 0) + 1 }))
    log('source_opened', { claim_id: claimId, doc_id: source.doc_id, element_id: source.element_id, automatic })

    // Remember the source link as clicked. Automatic opens (selecting a claim shows its first source)
    // do not count: the reviewer must click every link themselves. Always builds a NEW object and array.
    if (!automatic) {
      setOpenedSources((previous) => {
        const opened = previous[claimId] ?? []
        if (opened.includes(source.element_id)) return previous // already ticked
        return { ...previous, [claimId]: [...opened, source.element_id] }
      })
    }
  }

  // True when the reviewer has clicked every source link of this claim
  function allSourcesOpened(claim) {
    const opened = openedSources[claim.claim_id] ?? []
    return claim.sources.every((source) => opened.includes(source.element_id))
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

    // Condition C: a flagged claim cannot be approved until every one of its source links was clicked
    if (condition === 'C' && isFlagged(sentence) && !allSourcesOpened(sentence)) {
      setApproveWarning((previous) => ({ claimId: sentence.claim_id, attempt: (previous?.attempt ?? 0) + 1 }))
      log('approve_blocked', {
        claim_id: sentence.claim_id,
        sources_opened: (openedSources[sentence.claim_id] ?? []).length,
        sources_total: sentence.sources.length,
      })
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

  // The rows to highlight in yellow: the row just opened from the changes tab (C), otherwise
  // every source of the selected sentence (B and C; A has no sources)
  const highlightedIds = changeHighlightId
    ? [changeHighlightId]
    : selectedSentence?.sources?.map((source) => source.element_id) ?? []

  // Condition C: the extra "Changes since last year" tab next to D1-D4
  const changesTab = condition === 'C' && data.year_on_year
    ? {
        id: CHANGES_TAB,
        label: 'Changes since last year',
        content: <ChangesView changes={data.year_on_year} onOpenChangeSource={openChangeSource} />,
      }
    : null

  // Condition C: last year's document(s), i.e. every document a "last year" value in the changes table
  // comes from (D3 in the test sets, D2 in the practice set). A claim citing one of them gets the
  // "compare with the changes since last year" link.
  const previousYearDocIds = new Set((data.year_on_year ?? []).map((change) => change.previous_source.doc_id))
  function comparesWithLastYear(claim) {
    return claim.sources.some((source) => previousYearDocIds.has(source.doc_id))
  }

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

  // ...and the flagged claims whose source links have not all been clicked yet (also always empty in A and B)
  const uncheckedClaims = condition === 'C' ? data.claims.filter((claim) => isFlagged(claim) && !allSourcesOpened(claim)) : []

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
        {condition === 'C' && isFullSummaryOpen && (
          <FullSummary
            status={data.summary.status}
            paragraphIds={data.summary.paragraph_claim_ids}
            claims={data.claims}
            judgements={judgements}
            selectedClaimId={selectedClaimId}
            onSelectClaim={selectFromFullSummary}
          />
        )}
        {condition === 'C' && !isFullSummaryOpen && (
          <ClaimQueue
            status={data.summary.status}
            claims={data.claims}
            selectedClaimId={selectedClaimId}
            judgements={judgements}
            sortBy={claimSort}
            onSelectClaim={selectSentence}
            onChangeSort={changeClaimSort}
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
              mustOpenSources={isFlagged(selectedSentence)}
              openedElementIds={openedSources[selectedSentence.claim_id] ?? []}
              showApproveWarning={approveWarning?.claimId === selectedSentence.claim_id}
              onCloseApproveWarning={() => setApproveWarning(null)}
              comparesWithLastYear={comparesWithLastYear(selectedSentence)}
              onOpenChanges={openChangesFromClaim}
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
          extraTab={changesTab}
        />
        <FinalDecision
          participantId={participantId}
          setId={setId}
          condition={condition}
          claims={claimsForSubmission}
          undecidedClaims={undecidedClaims}
          uncheckedClaims={uncheckedClaims}
          onLog={log}
        />
      </section>

      {/* Condition C only: the audit log and full summary buttons (bottom left corner), and the audit log window */}
      {condition === 'C' && (
        <div className="c-corner-buttons">
          <button type="button" className="decision-button" onClick={openAuditLog}>
            ☰ Audit log
          </button>
          <button
            type="button"
            className={isFullSummaryOpen ? 'decision-button active' : 'decision-button'}
            aria-pressed={isFullSummaryOpen}
            onClick={toggleFullSummary}
          >
            {isFullSummaryOpen ? '▦ Back to claim cards' : '¶ Full summary'}
          </button>
        </div>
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
