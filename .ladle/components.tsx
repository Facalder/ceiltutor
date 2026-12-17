import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-sans/700.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import '@fontsource/ibm-plex-mono/600.css'
import * as React from 'react'
import type { GlobalProvider } from '@ladle/react'
import { IconProvider } from '../src/components/ui/icon-provider'
import { Toaster } from '../src/components/ui/toast'
import { TooltipProvider } from '../src/components/ui/tooltip'
import '../src/app/css/globals.css'

export const Provider: GlobalProvider = ({ children, globalState }) => {
  const isDark = globalState.theme === 'dark'

  React.useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    return () => {
      document.documentElement.classList.remove('dark')
    }
  }, [isDark])

  return (
    <div className={isDark ? 'dark' : undefined}>
      <div className="min-h-dvh bg-background p-4 font-sans text-foreground antialiased md:p-6">
        <IconProvider>
          <TooltipProvider>
            <Toaster>{children}</Toaster>
          </TooltipProvider>
        </IconProvider>
      </div>
    </div>
  )
}
