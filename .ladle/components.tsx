import type { GlobalProvider } from '@ladle/react'
import '../src/app/css/globals.css'

export const Provider: GlobalProvider = ({ children, globalState }) => {
  const isDark = globalState.theme === 'dark'

  return (
    <div className={isDark ? 'dark' : undefined}>
      <div className="min-h-screen bg-background p-6 text-foreground antialiased">{children}</div>
    </div>
  )
}
