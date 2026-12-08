import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Font Be Vietnam Pro cài offline (không gọi Google Fonts); mỗi file là một độ đậm
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
