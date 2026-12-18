import type { Story } from '@ladle/react'
import { GrainGradient } from '@/components/ui/grain-gradient'
import { AuthShowcasePanel } from '@/features/auth/components/auth-showcase-panel'

export default {
  title: 'UI / Grain Gradient dan Auth Showcase'
}

export const AzureGrainCanvas: Story = () => {
  return (
    <div className="h-[28rem] w-full overflow-hidden rounded-xl border border-border">
      <GrainGradient />
    </div>
  )
}

export const AuthShowcasePreview: Story = () => {
  return (
    <div className="grid min-h-[36rem] w-full grid-cols-1 overflow-hidden rounded-xl border border-border lg:grid-cols-2">
      <div className="flex items-center justify-center bg-background p-8">
        <p className="type-body-sm text-muted-foreground">Area Form Autentikasi (Kolom Kiri)</p>
      </div>
      <AuthShowcasePanel />
    </div>
  )
}
