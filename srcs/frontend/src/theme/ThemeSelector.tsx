import { useTheme, type Theme } from './ThemeContext'
import { useLanguage } from '../language/LanguageContext'
import { SelectMenu } from '../SelectMenu'

export function ThemeSelector() {
  const { theme, setTheme } = useTheme()
  const { t } = useLanguage()

  return (
    <SelectMenu<Theme>
      value={theme}
      onChange={setTheme}
      ariaLabel={t('chooseTheme')}
      className="theme-selector"
      align="right"
      options={[
        { value: 'gta', label: t('themeViceCity') },
        { value: 'default', label: t('themeDefault') },
        { value: 'dark', label: t('themeDark') },
      ]}
    />
  )
}
