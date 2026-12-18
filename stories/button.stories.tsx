import * as React from 'react'
import type { Story } from '@ladle/react'
import {
  CheckCircleIcon,
  PaperPlaneTiltIcon,
  TextBIcon,
  TextItalicIcon,
  TextUnderlineIcon
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from '@/components/ui/button-group'
import { Spinner } from '@/components/ui/spinner'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export default {
  title: 'UI / Tombol dan Aksi'
}

export const Variants: Story = () => (
  <div className="flex flex-col gap-6">
    <div className="flex flex-wrap items-center gap-3">
      <Button>Kirim ke Tutor</Button>
      <Button variant="secondary">Simpan Draf</Button>
      <Button variant="outline">Lihat Test Case</Button>
      <Button variant="ghost">Lewati</Button>
      <Button variant="destructive">Cabut Sesi</Button>
      <Button variant="link">Baca Panduan</Button>
    </div>
    <div className="flex flex-wrap items-center gap-3">
      <Button size="sm">Kecil</Button>
      <Button size="default">Standar</Button>
      <Button size="lg">Besar</Button>
      <Button size="icon" aria-label="Kirim pesan">
        <PaperPlaneTiltIcon />
      </Button>
      <ThemeToggle />
      <Button disabled>
        <Spinner data-icon="inline-start" />
        Memproses…
      </Button>
    </div>
  </div>
)

export const Interactive: Story<{ label: string; disabled: boolean }> = ({ label, disabled }) => {
  const [count, setCount] = React.useState(0)

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button disabled={disabled} onClick={() => setCount((prev) => prev + 1)}>
        <CheckCircleIcon data-icon="inline-start" />
        {label}
      </Button>
      <span className="text-sm text-muted-foreground tabular-nums">Diklik {count} kali</span>
    </div>
  )
}

Interactive.args = {
  label: 'Konfirmasi Langkah',
  disabled: false
}

export const GroupsAndToggles: Story = () => {
  const [lang, setLang] = React.useState('go')
  const [bold, setBold] = React.useState(false)

  return (
    <div className="flex flex-col gap-6">
      <ButtonGroup>
        <ButtonGroupText>Bahasa</ButtonGroupText>
        <ButtonGroupSeparator />
        <Button variant="outline" onClick={() => setLang('go')}>
          Go
        </Button>
        <Button variant="outline" onClick={() => setLang('java')}>
          Java
        </Button>
      </ButtonGroup>

      <div className="flex flex-wrap items-center gap-4">
        <Toggle
          variant="outline"
          pressed={bold}
          onPressedChange={setBold}
          aria-label="Sorot baris bug"
        >
          <TextBIcon />
        </Toggle>
        <ToggleGroup
          value={[lang]}
          onValueChange={(next) => {
            if (next[0]) {
              setLang(next[0])
            }
          }}
        >
          <ToggleGroupItem value="go" aria-label="Pilih bahasa Go">
            <TextItalicIcon />
            Go
          </ToggleGroupItem>
          <ToggleGroupItem value="java" aria-label="Pilih bahasa Java">
            <TextUnderlineIcon />
            Java
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
    </div>
  )
}
