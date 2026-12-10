import { useTheme, type Theme } from './ThemeContext'

export function ThemeSelector() {
  const { theme, setTheme } = useTheme()

  return (
    <select
      aria-label="Choose theme"
      value={theme}
      onChange={event => setTheme(event.target.value as Theme)}
      className="theme-selector"
    >
      <option value="gta">Vice City</option>
      <option value="default">Default</option>
      <option value="dark">Dark</option>
    </select>
  )
}
