import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AssistantWidget from './AssistantWidget.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <AssistantWidget />
  </StrictMode>,
)
