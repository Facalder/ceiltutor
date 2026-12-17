import type { Story } from '@ladle/react'
import { Button } from '@/components/ui/button'

export const Variants: Story = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Button>Default</Button>
    <Button variant="secondary">Secondary</Button>
    <Button variant="outline">Outline</Button>
    <Button variant="ghost">Ghost</Button>
    <Button variant="destructive">Destructive</Button>
    <Button variant="link">Link</Button>
  </div>
)

export const Interactive: Story<{ label: string; disabled: boolean }> = ({ label, disabled }) => (
  <Button disabled={disabled}>{label}</Button>
)

Interactive.args = {
  label: 'Kirim Jawaban',
  disabled: false
}
