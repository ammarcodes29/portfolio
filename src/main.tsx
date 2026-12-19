import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/vt323/index.css'
import './styles/global.css'
import './styles/scene.css'
import './styles/boot.css'
import './styles/os.css'
import './styles/apps.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
