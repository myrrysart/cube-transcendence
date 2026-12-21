import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './theme/themes.css'
import { App } from './App'
import { LegalPage } from './LegalPage'
import { ThemeProvider } from './theme/ThemeContext'
import { LanguageProvider, useLanguage } from './language/LanguageContext'

function NotFoundPage() {
  const { t } = useLanguage()
  return (
    <main id="main-content" className="legal-page not-found-page">
      <svg viewBox="0 0 120 120" width="96" height="96" role="img" aria-label="?" className="not-found-circle">
        <circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" strokeWidth="6" strokeDasharray="10 6" />
        <text x="60" y="76" textAnchor="middle" fontSize="52" fontWeight="800" fill="currentColor">?</text>
      </svg>
      <h1>{t('notFoundTitle')}</h1>
      <p>{t('notFoundBody')}</p>
      <a href="/">← {t('backToGame')}</a>
    </main>
  )
}

function LegalFooter() {
  const { t } = useLanguage()
  return (
    <footer className="legal-footer" aria-label={t('legalInformation')}>
      <a href="/privacy" target="_blank" rel="noopener">{t('privacyPolicy')}</a>
      <a href="/terms" target="_blank" rel="noopener">{t('termsOfService')}</a>
    </footer>
  )
}

const path = window.location.pathname
const page = path === '/privacy' ? 'privacy' : path === '/terms' ? 'terms' : undefined
const isRoot = path === '/'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <ThemeProvider>
        <>
          {page ? <LegalPage page={page} /> : isRoot ? <App /> : <NotFoundPage />}
          <LegalFooter />
        </>
      </ThemeProvider>
    </LanguageProvider>
  </StrictMode>,
)
