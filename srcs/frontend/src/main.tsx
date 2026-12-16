import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './theme/themes.css'
import { App } from './App'
import { LegalPage } from './LegalPage'
import { ThemeProvider } from './theme/ThemeContext'
import { LanguageProvider, useLanguage } from './language/LanguageContext'


function LegalFooter() {
  const { t } = useLanguage()
  return <footer className="legal-footer" aria-label={t("legalInformation")}>
    <a href="/privacy" target="_blank" rel="noopener">{t("privacyPolicy")}</a>
    <a href="/terms" target="_blank" rel="noopener">{t("termsOfService")}</a>
  </footer>
}

const path = window.location.pathname
const page = path === '/privacy' ? 'privacy' : path === '/terms' ? 'terms' : undefined

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <ThemeProvider>
      <>
        {page ? <LegalPage page={page} /> : <App />}
        <LegalFooter />
      </>
      </ThemeProvider>
    </LanguageProvider>
  </StrictMode>,
)
