import privacy from '../../../docs/privacy-policy.md?raw'
import terms from '../../../docs/terms-of-service.md?raw'
import privacyFi from '../../../docs/privacy-policy.fi.md?raw'
import privacyZh from '../../../docs/privacy-policy.zh-CN.md?raw'
import termsFi from '../../../docs/terms-of-service.fi.md?raw'
import termsZh from '../../../docs/terms-of-service.zh-CN.md?raw'
import { useLanguage } from './language/LanguageContext'

export function LegalPage({ page }: { readonly page: 'privacy' | 'terms' }) {
  const { t, language } = useLanguage()
  const documents = { en: { privacy, terms }, fi: { privacy: privacyFi, terms: termsFi }, 'zh-CN': { privacy: privacyZh, terms: termsZh } }
  const content = documents[language][page]
  const blocks = content.replace(/<!--[\s\S]*?-->/g, '').trim().split(/\n\s*\n/)

  return <main id="main-content" className="legal-page">
    <a href="/">← {t("backToGame")}</a>
    <article lang={language} aria-label={page === "privacy" ? t("privacyPolicy") : t("termsOfService")}>
      {blocks.map((block, index) => {
        if (block.startsWith('# ')) return <h1 key={index}>{block.slice(2)}</h1>
        if (block.startsWith('## ')) return <h2 key={index}>{block.slice(3)}</h2>
        if (block.startsWith('- ')) return <ul key={index}>{block.split('\n').map((item, itemIndex) => <li key={itemIndex}>{item.slice(2)}</li>)}</ul>
        return <p key={index}>{block.replace(/\n/g, ' ')}</p>
      })}
    </article>
  </main>
}
