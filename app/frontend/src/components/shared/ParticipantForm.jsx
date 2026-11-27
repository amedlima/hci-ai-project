import { useState } from 'react'

// The first screen: the researcher types the participant's anonymous ID (P01, P02 ...).
// The ID is kept only in React state, so reloading the page asks for it again.
// Calls onStart(id) once a valid ID has been entered.
const ID_PATTERN = /^P\d{2}$/ // same rule as the backend: "P" + two digits, never a name

function ParticipantForm({ onStart }) {
  const [value, setValue] = useState('')

  const id = value.trim().toUpperCase() // accept "p01" and turn it into "P01"
  const isValid = ID_PATTERN.test(id)

  function handleSubmit(event) {
    event.preventDefault() // stop the browser from reloading the page
    if (isValid) onStart(id)
  }

  return (
    <main className="participant-screen">
      <form className="modal" onSubmit={handleSubmit}>
        <h2>Start a session</h2>
        <label htmlFor="participant-id">Participant ID</label>
        <input
          id="participant-id"
          className="participant-input"
          autoFocus
          autoComplete="off"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="e.g. P01"
          aria-describedby="participant-help"
        />
        <p id="participant-help" className="participant-help">
          Please enter an anonymous ID from the assignment table (P01 - P10).
        </p>
        <div className="modal-actions">
          <button type="submit" className="decision-button sign-off" disabled={!isValid}>
            Start
          </button>
        </div>
      </form>
    </main>
  )
}

export default ParticipantForm
