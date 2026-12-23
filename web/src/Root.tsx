import { lazy, Suspense } from 'react'
import App from './App.tsx'

// Staff page, kept apart so guests do not download it
const MenuSamplesPage = lazy(() => import('./features/menu-samples/MenuSamplesPage.tsx'))

export function Root() {
  if (window.location.pathname.replace(/\/+$/, '') === '/staff/menu-samples') {
    return <Suspense fallback={<p>Loading…</p>}><MenuSamplesPage /></Suspense>
  }
  return <App />
}
