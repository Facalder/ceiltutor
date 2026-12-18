'use client'

import { TerminalIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { GrainGradient } from '@/components/ui/grain-gradient'
import { CodeProse, Pre } from '@/components/ui/pre'

const SAMPLE_GO_CODE = `package main

func sumPositive(nums []int) int {
	total := 0
	for i := 0; i <= len(nums); i++ {
		if nums[i] > 0 {
			total += nums[i]
		}
	}
	return total
}`

const SAMPLE_GUIDANCE =
  'Periksa kondisi berhenti loop pada baris 5: `i <= len(nums)`. Untuk slice berisi 3 elemen, indeks valid terakhir adalah `2`.'

export function AuthShowcasePanel() {
  return (
    <aside className="relative hidden overflow-hidden border-l border-divider bg-surface lg:flex lg:flex-col lg:items-center lg:justify-center lg:p-8 xl:p-12">
      <GrainGradient
        colorLight="#dbeafe"
        colorMid="#146ef5"
        colorDark="#071529"
        angle={-18}
        position={0.06}
        curve={0.44}
        softness={0.18}
        scale={1.05}
        grain={0.2}
        grainSize={1}
        speed={0.55}
        className="absolute inset-0"
      />

      <div className="relative z-10 flex w-full max-w-lg min-w-0 flex-col gap-4">
        <Pre
          language="go"
          title="sum_positive.go"
          lineNumbers
          highlightLines={[5]}
          className="shadow-xl"
        >
          {SAMPLE_GO_CODE}
        </Pre>

        <div className="overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xl">
          <div className="flex items-center justify-between gap-2 border-b border-divider px-4 py-2.5 text-xs text-muted-foreground">
            <div className="flex min-w-0 items-center gap-2">
              <TerminalIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate font-medium text-foreground">
                Sesi Debugging Terstruktur
              </span>
            </div>
            <Badge variant="status">Go</Badge>
          </div>

          <div className="flex flex-col gap-3 p-4">
            <div
              translate="no"
              className="rounded-lg border border-destructive/25 bg-destructive-surface px-3 py-2 font-mono text-xs text-destructive"
            >
              panic: runtime error: index out of range [3] with length 3
            </div>

            <div className="flex flex-col gap-1">
              <span className="type-label text-muted-foreground">Peserta</span>
              <p className="type-body-sm text-foreground">
                Mengapa fungsi sumPositive panic saat input [4, -1, 7]?
              </p>
            </div>

            <div className="flex flex-col gap-1 rounded-lg bg-surface p-3">
              <span className="type-label text-primary">Tutor</span>
              <CodeProse codeSize="sm">{SAMPLE_GUIDANCE}</CodeProse>
            </div>
          </div>
        </div>
      </div>
    </aside>
  )
}
