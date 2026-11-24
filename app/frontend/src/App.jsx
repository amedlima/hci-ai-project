import { useEffect, useState } from 'react'
import './App.css'
import { API_BASE } from './api.js'
import TaskScreen from './components/shared/TaskScreen.jsx'

function App() {
  const [studySets, setStudySets] = useState([])              // [{set_id, label, client}, ...] from /api/sets
  const [selectedSetId, setSelectedSetId] = useState('set1')  // which set is shown
  const [condition, setCondition] = useState('A')             // which study condition is shown

  // Load the list of sets once, when the app starts
  useEffect(() => {
    let ignore = false
    fetch(`${API_BASE}/api/sets`)
      .then((response) => response.json())
      .then((json) => {
        if (!ignore) setStudySets(json)
      })
      .catch(() => {}) // if the backend is down, TaskScreen already shows an error message
    return () => { ignore = true }
  }, [])

  // key: choosing another set or condition throws the old TaskScreen away and builds a
  // fresh one, so the summary, the documents and the open tab all start again.
  return (
    <TaskScreen
      key={`${condition}-${selectedSetId}`}
      condition={condition}
      onSelectCondition={setCondition}
      setId={selectedSetId}
      sets={studySets}
      onSelectSet={setSelectedSetId}
    />
  )
}

export default App
