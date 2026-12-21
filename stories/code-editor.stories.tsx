import * as React from 'react'
import type { Story } from '@ladle/react'
import { Button } from '@/components/ui/button'
import { CodeEditor, CodeEditorSkeleton } from '@/components/ui/code-editor'
import { formatCodeText, type CodeEditorLanguage } from '@/components/ui/code-editor/code-format'
import { Pre } from '@/components/ui/pre'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export default {
  title: 'UI / Code Editor dan Formatter'
}

const sampleGoStarter = `package main

import "fmt"

func sumEven(nums []int) int {
\ttotal := 0
\tfor i := 0; i < len(nums)-1; i++ {
\t\tif nums[i]%2 == 0 {
\t\t\ttotal += nums[i]
\t\t}
\t}
\treturn total
}

func main() {
\tfmt.Println(sumEven([]int{2, 4, 6}))
}`

const sampleJavaStarter = `public class LinearSearch {
    public static int findIndex(int[] arr, int target) {
        for (int i = 0; i <= arr.length; i++) {
            if (arr[i] == target) {
                return i;
            }
        }
        return -1;
    }
}`

const messySamples: Record<'go' | 'java' | 'json', string> = {
  go: `package main\n\nimport "fmt"\n\nfunc sumEven(nums []int) int {   \n total := 0   \nfor i := 0; i < len(nums); i++ {\nif nums[i]%2 == 0 {\n total += nums[i]\n}\n}\n   return total\n}\n\nfunc main() {\nfmt.Println(sumEven([]int{2, 4, 6}))\n}`,
  java: `public class LinearSearch {\npublic static int findIndex(int[] arr, int target) {\nfor (int i = 0; i < arr.length; i++) {\nif (arr[i] == target) {\nreturn i;\n}\n}\nreturn -1;\n}\n}`,
  json: `{"problemCode":"GO-LOOP-01","language":"go","testCases":[{"input":"[2,4,6]","expectedOutput":"12","actualOutput":"6"}]}`
}

export const GoEditorWithDraftPersistence: Story = () => {
  const [savedCode, setSavedCode] = React.useState(sampleGoStarter)
  const [code, setCode] = React.useState(sampleGoStarter)

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="type-section-title">Editor Paket Soal Go</span>
        <Button
          type="button"
          size="sm"
          onClick={() => setSavedCode(code)}
          disabled={code === savedCode}
        >
          Simpan ke Server
        </Button>
      </div>

      <CodeEditor
        title="sum_even.go"
        language="go"
        enableAutocomplete
        value={code}
        savedValue={savedCode}
        onChange={setCode}
        maxLength={20000}
        draftScope="ladle-problem"
        draftEntityId="go-sum-even"
        userScope="admin-demo"
        warnUnsaved
      />
    </div>
  )
}

export const CodeFormatterAndShiki: Story = () => {
  const [language, setLanguage] = React.useState<'go' | 'java' | 'json'>('go')
  const [code, setCode] = React.useState(messySamples.go)

  const formattedResult = formatCodeText(code, language as CodeEditorLanguage)
  const shikiPreview = formattedResult.ok ? formattedResult.formatted : code

  const handleSwitchLanguage = (values: string[]) => {
    const next = values[0]
    if (next === 'go' || next === 'java' || next === 'json') {
      setLanguage(next)
      setCode(messySamples[next])
    }
  }

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          value={[language]}
          onValueChange={handleSwitchLanguage}
          variant="outline"
          size="sm"
        >
          <ToggleGroupItem value="go">Go</ToggleGroupItem>
          <ToggleGroupItem value="java">Java</ToggleGroupItem>
          <ToggleGroupItem value="json">JSON</ToggleGroupItem>
        </ToggleGroup>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setCode(messySamples[language])}
        >
          Muat Contoh Berantakan
        </Button>
      </div>

      <CodeEditor
        title={`Editor & Formatter (${language.toUpperCase()})`}
        language={language}
        value={code}
        savedValue={messySamples[language]}
        onChange={setCode}
        maxLength={20000}
      />

      <Pre
        title={`Pratinjau Shiki (GitHub Light / Dark Dimmed · ${language})`}
        language={language}
        lineNumbers
        wrapToggle
      >
        {shikiPreview}
      </Pre>
    </div>
  )
}

export const JavaReadOnlyWithFaultHighlight: Story = () => {
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <CodeEditor
        title="LinearSearch.java (Lokasi Referensi Bug)"
        language="java"
        value={sampleJavaStarter}
        readOnly
        highlightLines={[3]}
      />

      <Pre
        title="Perbandingan Shiki dengan Penandaan Baris"
        language="go"
        lineNumbers
        wrapToggle
        removedLines={[7]}
        addedLines={[8]}
        highlightLines={[10]}
      >
        {sampleGoStarter}
      </Pre>

      <CodeEditorSkeleton />
    </div>
  )
}
