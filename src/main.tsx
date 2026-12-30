import '@fontsource-variable/public-sans'
import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { AuthGate } from './auth'
import { applyCachedTheme } from './lib/theme'
import { useBackend } from './mode'
import { StoreProvider } from './store'
import { DemoStoreProvider } from './store.demo'
import './styles.css'

applyCachedTheme() // the colours the admin chose, before the first paint

/** With a backend: sign in first, then load from the server. Without: sample data in the browser. */
const Data = ({ children }: { children: ReactNode }) =>
  useBackend ? <AuthGate><StoreProvider>{children}</StoreProvider></AuthGate> : <DemoStoreProvider>{children}</DemoStoreProvider>

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Data>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Data>
  </StrictMode>,
)
