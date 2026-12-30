import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App.jsx'

// The sections do not exist when the browser first looks for #packages and the like.
function Page() {
  useEffect(() => { document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }) }, [])
  return <App />
}
createRoot(document.getElementById('root')).render(<Page />)
