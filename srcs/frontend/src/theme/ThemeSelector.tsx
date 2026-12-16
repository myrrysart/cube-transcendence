import { useTheme, type Theme } from './ThemeContext'
import { useLanguage } from '../language/LanguageContext'

export function ThemeSelector() {
  const { theme, setTheme } = useTheme()
  const { t } = useLanguage()

  return (
    <select
      aria-label={t("chooseTheme")}
      value={theme}
      onChange={event => setTheme(event.target.value as Theme)}
      className="theme-selector"
    >
      <option value="gta">{t('themeViceCity')}</option>
      <option value="default">{t('themeDefault')}</option>
      <option value="dark">{t('themeDark')}</option>
    </select>
  )
}
