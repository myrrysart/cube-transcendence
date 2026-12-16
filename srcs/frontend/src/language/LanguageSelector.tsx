import { useLanguage, type Language } from './LanguageContext'

const languages: { code: Language; flag: string; label: string }[] = [
  { code: 'en', flag: '🇬🇧', label: 'English' },
  { code: 'fi', flag: '🇫🇮', label: 'Suomi' },
  { code: 'zh-CN', flag: '🇨🇳', label: '简体中文' },
]

export function LanguageSelector() {
  const { language, setLanguage, t } = useLanguage()
  return (
    <div className="language-selector" role="group" aria-label={t('chooseLanguage')}>
      {languages.map(item => (
        <button key={item.code} type="button"
          className={`language-option${language === item.code ? ' is-active' : ''}`}
          aria-label={item.label} aria-pressed={language === item.code}
          onClick={() => setLanguage(item.code)}>
          {item.flag}
        </button>
      ))}
    </div>
  )
}
