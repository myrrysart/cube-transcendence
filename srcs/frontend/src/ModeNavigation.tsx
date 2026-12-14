import { ThemeSelector } from './theme/ThemeSelector'
import type { Account } from '../../core/protocol'

export type AppScreen = 'home' | 'practice' | 'creator' | 'protocol'

export function ModeNavigation({
  screen,
  onNavigate,
  account,
  onProfile,
  onSignOut,
}: {
  screen: AppScreen
  onNavigate: (screen: AppScreen) => void
  account?: Account
  onProfile?: () => void
  onSignOut?: () => void
}) {
  const modes: { id: AppScreen; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'practice', label: 'Solo practice' },
    { id: 'creator', label: 'Creator studio' },
    { id: 'protocol', label: 'Protocol inspector' },
  ]

  return (
    <header className="app-header">
      <a className="app-brand" href="/" aria-label="Cube Arena home" onClick={(event) => { event.preventDefault(); onNavigate("home") }}>
        <span className="app-brand-mark">C</span>
        <span>CUBE<span className="app-brand-accent">.ARENA</span></span>
      </a>


      <div className="app-header-actions">
        <ThemeSelector />
        {account && (
          <details className="account-menu">
            <summary aria-label={`Account menu for ${account.label}`}>
              <span className="account-avatar" aria-hidden="true">
                {account.label.slice(0, 2).toUpperCase()}
              </span>
              <span className="account-menu-label">{account.label}</span>
            </summary>
            <div className="account-menu-panel">
              <p className="account-menu-name">{account.label}</p>
              <button type="button" onClick={onProfile}>My Profile</button>
              <button type="button" className="account-signout" onClick={onSignOut}>Log Out</button>
            </div>
          </details>
        )}
      </div>
    </header>
  )
}
