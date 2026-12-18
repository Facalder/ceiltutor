'use client'

import * as React from 'react'
import { flushSync } from 'react-dom'
import { MoonIcon, SunIcon } from '@phosphor-icons/react'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'

interface ViewTransitionHandle {
  ready: Promise<unknown>
  finished: Promise<unknown>
}

type StartViewTransitionFn = (callback: () => void) => ViewTransitionHandle

const THEME_FALLBACK_DURATION_MS = 260

export interface ThemeToggleProps extends Omit<
  React.ComponentProps<typeof Button>,
  'onClick' | 'children'
> {}

function syncRootTheme(nextTheme: 'light' | 'dark'): void {
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.classList.add(nextTheme)
  root.style.colorScheme = nextTheme
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function getStartViewTransition(): StartViewTransitionFn | null {
  if (typeof document === 'undefined') {
    return null
  }
  const candidate = (document as unknown as { startViewTransition?: StartViewTransitionFn })
    .startViewTransition
  return typeof candidate === 'function' ? candidate.bind(document) : null
}

export function ThemeToggle({
  variant = 'outline',
  size = 'icon',
  'aria-label': ariaLabel = 'Ubah tema tampilan',
  ...props
}: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme()
  const iconRef = React.useRef<HTMLSpanElement>(null)
  const transitionIdRef = React.useRef(0)
  const fallbackTimerRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    return () => {
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current)
      }
      document.documentElement.removeAttribute('data-theme-transition')
      document.documentElement.removeAttribute('data-theme-vt')
    }
  }, [])

  const handleToggle = () => {
    const root = document.documentElement
    const isCurrentlyDark = resolvedTheme === 'dark' || root.classList.contains('dark')
    const nextTheme = isCurrentlyDark ? 'light' : 'dark'

    const applyTheme = () => {
      flushSync(() => {
        setTheme(nextTheme)
      })
      syncRootTheme(nextTheme)
    }

    if (prefersReducedMotion()) {
      applyTheme()
      return
    }

    const startViewTransition = getStartViewTransition()
    if (startViewTransition) {
      const currentId = ++transitionIdRef.current
      const iconEl = iconRef.current
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current)
        fallbackTimerRef.current = null
      }
      root.removeAttribute('data-theme-transition')
      root.setAttribute('data-theme-vt', '')
      if (iconEl) {
        iconEl.style.viewTransitionName = 'theme-toggle-icon'
      }

      const transition = startViewTransition(applyTheme)
      transition.ready
        .catch(() => {})
        .finally(() => {
          if (transitionIdRef.current === currentId) {
            root.removeAttribute('data-theme-vt')
          }
        })
      transition.finished
        .catch(() => {})
        .finally(() => {
          if (transitionIdRef.current === currentId && iconEl) {
            iconEl.style.viewTransitionName = ''
          }
        })
      return
    }

    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current)
    }
    root.setAttribute('data-theme-transition', '')
    applyTheme()
    fallbackTimerRef.current = window.setTimeout(() => {
      root.removeAttribute('data-theme-transition')
      fallbackTimerRef.current = null
    }, THEME_FALLBACK_DURATION_MS)
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      aria-label={ariaLabel}
      data-slot="theme-toggle"
      onClick={handleToggle}
      {...props}
    >
      <span
        ref={iconRef}
        className="relative flex size-4 items-center justify-center"
        aria-hidden="true"
      >
        <SunIcon className="absolute size-4 scale-0 -rotate-45 opacity-0 transition-[transform,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] dark:scale-100 dark:rotate-0 dark:opacity-100" />
        <MoonIcon className="absolute size-4 scale-100 rotate-0 opacity-100 transition-[transform,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] dark:scale-0 dark:rotate-45 dark:opacity-0" />
      </span>
    </Button>
  )
}
