import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'

export type SelectOption<T extends string> = {
  readonly value: T
  readonly label: string
}

type SelectMenuProps<T extends string> = {
  readonly id?: string
  readonly value: T
  readonly options: readonly SelectOption<T>[]
  readonly onChange: (value: T) => void
  readonly disabled?: boolean
  readonly ariaLabel: string
  readonly labelledBy?: string
  readonly className?: string
  readonly align?: 'left' | 'right'
}

export function SelectMenu<T extends string>({
  id,
  value,
  options,
  onChange,
  disabled = false,
  ariaLabel,
  labelledBy,
  className,
  align = 'left',
}: SelectMenuProps<T>) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([])
  const listboxId = useId()
  const valueId = useId()

  const selectedIndex = Math.max(0, options.findIndex(option => option.value === value))
  const selected = options[selectedIndex]

  useEffect(() => {
    if (disabled && open) setOpen(false)
  }, [disabled, open])

  useEffect(() => {
    if (!open) return

    optionRefs.current[selectedIndex]?.focus()

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, selectedIndex])

  const openMenu = () => {
    if (disabled || options.length === 0) return
    setActiveIndex(selectedIndex)
    setOpen(true)
  }

  const moveFocus = (nextIndex: number) => {
    if (options.length === 0) return
    const wrapped = (nextIndex + options.length) % options.length
    setActiveIndex(wrapped)
    optionRefs.current[wrapped]?.focus()
  }

  const selectOption = (nextValue: T) => {
    setOpen(false)
    if (nextValue !== value) onChange(nextValue)
    triggerRef.current?.focus()
  }

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    if (open) {
      setOpen(false)
      return
    }
    openMenu()
  }

  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveFocus(activeIndex + 1)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveFocus(activeIndex - 1)
      return
    }
    if (event.key === 'Home') {
      event.preventDefault()
      moveFocus(0)
      return
    }
    if (event.key === 'End') {
      event.preventDefault()
      moveFocus(options.length - 1)
      return
    }
    if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  const triggerClassName = className ? `select-menu-trigger ${className}` : 'select-menu-trigger'
  const listClassName = align === 'right' ? 'select-menu-list align-right' : 'select-menu-list'

  return (
    <div ref={rootRef} className="select-menu">
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        className={triggerClassName}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-labelledby={labelledBy ? `${labelledBy} ${valueId}` : undefined}
        aria-label={labelledBy ? undefined : `${ariaLabel}: ${selected?.label ?? ''}`}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
      >
        <span id={valueId} className="select-menu-value">{selected?.label ?? ''}</span>
        <span className="select-menu-chevron" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className={listClassName}
          onKeyDown={handleListKeyDown}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value
            return (
              <button
                key={option.value}
                ref={element => { optionRefs.current[index] = element }}
                type="button"
                role="option"
                aria-selected={isSelected}
                tabIndex={index === activeIndex ? 0 : -1}
                className={isSelected ? 'select-menu-option is-selected' : 'select-menu-option'}
                onClick={() => selectOption(option.value)}
                onFocus={() => setActiveIndex(index)}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
