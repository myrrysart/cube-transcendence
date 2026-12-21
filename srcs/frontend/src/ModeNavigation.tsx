import { useEffect, useRef } from 'react'
import { Box } from 'lucide-react'
import { ThemeSelector } from './theme/ThemeSelector'
import { LanguageSelector } from './language/LanguageSelector'
import { useLanguage } from './language/LanguageContext'
import type { Account } from '../../core/protocol'

export type AppScreen = 'home' | 'practice' | 'creator' | 'protocol'

function avatarInitials(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
  return (parts[0] ?? '??').slice(0, 2).toUpperCase().padEnd(2, '?')
}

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
  const { t } = useLanguage()
  const accountMenuRef = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const closeOnOutside = (event: PointerEvent) => {
      const menu = accountMenuRef.current
      if (menu && event.target instanceof Node && !menu.contains(event.target)) {
        menu.removeAttribute('open')
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') accountMenuRef.current?.removeAttribute('open')
    }
    document.addEventListener('pointerdown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  const modes: { id: AppScreen; label: string }[] = [
    { id: 'home', label: t('navHome') },
    { id: 'practice', label: t('navPractice') },
    { id: 'creator', label: t('navCreator') },
    { id: 'protocol', label: t('navProtocol') },
  ]

  return (
    <header className="app-header">
      <a className="app-brand" href="/" aria-label="Cube Arena home" onClick={(event) => { event.preventDefault(); onNavigate("home") }}>
        <span className="app-brand-mark" aria-hidden="true">
          <svg viewBox="0 0 80 80" className="app-brand-c">
            <path d="M66 13H21Q13 13 13 21V59Q13 67 21 67H66" />
          </svg>
          <Box className="app-brand-cube" strokeWidth={1.7} />
        </span>
        <span>CUBE<span className="app-brand-accent">.ARENA</span></span>
      </a>


      <div className="app-header-actions">
        <ThemeSelector />
        {account && (
          <details className="account-menu" ref={accountMenuRef}>
            <summary aria-label={`Account menu for ${account.label}`}>
              <span className="account-avatar" aria-hidden="true">
                {account.avatarUrl && account.avatarUrl !== '/default-avatar.svg' ? <img src={account.avatarUrl} alt="" /> : avatarInitials(account.label)}
              </span>
              <span className="account-menu-label">{account.label}</span>
            </summary>
            <div className="account-menu-panel">
              <p className="account-menu-name">{account.label}</p>
              <button type="button" onClick={onProfile}>{t('accountProfile')}</button>
              <button type="button" className="account-signout" onClick={onSignOut}>{t('accountLogout')}</button>
              <LanguageSelector />
            </div>
          </details>
        )}
      </div>
    </header>
  )
}
