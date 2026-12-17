import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-sans/700.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import '@fontsource/ibm-plex-mono/600.css'
import type { GlobalProvider } from '@ladle/react'
import '../src/app/css/globals.css'

export const Provider: GlobalProvider = ({ children, globalState }) => {
  const isDark = globalState.theme === 'dark'

  return (
    <div className={isDark ? 'dark' : undefined}>
      <div className="min-h-screen bg-background p-6 font-sans text-foreground antialiased">
        {children}
      </div>
    </div>
  )
}
