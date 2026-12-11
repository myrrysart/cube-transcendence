import { useTheme, type Theme } from './ThemeContext';

export function ThemeSelector() {
  const { theme, setTheme } = useTheme();

  return (
    <select
      aria-label="Choose theme"
      value={theme}
      onChange={(event) => setTheme(event.target.value as Theme)}
      className="h-9 rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-foreground outline-none transition-colors focus:border-primary"
    >
      <option value="default">Default</option>
      <option value="dark">Dark</option>
      <option value="gta">GTA</option>
    </select>
  );
}
