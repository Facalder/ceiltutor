import * as React from 'react'
import type { Story } from '@ladle/react'
import {
  BinocularsIcon,
  CheckCircleIcon,
  FileCodeIcon,
  GlobeIcon,
  PaperclipIcon
} from '@phosphor-icons/react'
import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle
} from '@/components/ui/attachment'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import {
  Chat,
  ChatComposer,
  ChatComposerCounter,
  ChatComposerFooter,
  ChatComposerInput,
  ChatComposerMenu,
  ChatComposerMenuCheckboxItem,
  ChatComposerMenuContent,
  ChatComposerMenuGroup,
  ChatComposerMenuItem,
  ChatComposerMenuSeparator,
  ChatComposerMenuTrigger,
  ChatComposerSubmit,
  ChatComposerTools,
  ChatDescription,
  ChatEmpty,
  ChatHeader,
  ChatMessages,
  ChatSuggestion,
  ChatSuggestions,
  ChatThinking,
  ChatTitle
} from '@/components/ui/chat'
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle
} from '@/components/ui/code-block'
import { Marker, MarkerContent } from '@/components/ui/marker'
import { Message, MessageAvatar, MessageContent, MessageHeader } from '@/components/ui/message'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport
} from '@/components/ui/message-scroller'
import {
  ModelSelector,
  ModelSelectorContent,
  ModelSelectorGroup,
  ModelSelectorItem,
  ModelSelectorList,
  ModelSelectorName,
  ModelSelectorSeparator,
  ModelSelectorTrigger,
  ModelSelectorValue,
  type ModelSelectorOption
} from '@/components/ui/model-selector'
import { CodeProse, InlineCode, Pre } from '@/components/ui/pre'
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSubmit,
  QuestionnaireTitle
} from '@/components/ui/questionnaire'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Trace, TraceIcon, TraceLine, TraceTitle } from '@/components/ui/trace'
import { useHighlightedCode } from '@/hooks/use-highlighted-code'

export default {
  title: 'UI / Chat Kode dan Kuesioner'
}

const sampleGoCode = `package main

func sumEven(nums []int) int {
	total := 0
	for i := 0; i < len(nums)-1; i++ {
		if nums[i]%2 == 0 {
			total += nums[i]
		}
	}
	return total
}`

export const WorkspaceAndChat: Story = () => {
  const highlightedLines = useHighlightedCode(sampleGoCode, 'go')

  return (
    <div className="h-[32rem] max-w-5xl rounded-xl border">
      <ResizablePanelGroup orientation="horizontal">
        <ResizablePanel defaultSize={48} minSize={30}>
          <ScrollArea className="h-full p-4">
            <div className="flex flex-col gap-4">
              <CodeBlock>
                <CodeBlockHeader>
                  <CodeBlockTitle>sum_even.go</CodeBlockTitle>
                  <CodeBlockActions>
                    <CodeBlockCopyButton value={sampleGoCode} />
                  </CodeBlockActions>
                </CodeBlockHeader>
                <CodeBlockContent lineNumbers>{highlightedLines}</CodeBlockContent>
              </CodeBlock>

              <Attachment state="done">
                <AttachmentMedia variant="icon">
                  <FileCodeIcon />
                </AttachmentMedia>
                <AttachmentContent>
                  <AttachmentTitle>sum_even_test.go</AttachmentTitle>
                  <AttachmentDescription>Go · 4 kasus uji</AttachmentDescription>
                </AttachmentContent>
              </Attachment>
            </div>
          </ScrollArea>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize={52} minSize={35}>
          <div className="flex h-full flex-col p-4">
            <MessageScrollerProvider autoScroll>
              <MessageScroller className="flex-1">
                <MessageScrollerViewport>
                  <MessageScrollerContent>
                    <MessageScrollerItem messageId="m0">
                      <Marker variant="separator">
                        <MarkerContent>Sesi Debugging Dimulai</MarkerContent>
                      </Marker>
                    </MessageScrollerItem>
                    <MessageScrollerItem messageId="m1" scrollAnchor>
                      <Message align="end">
                        <MessageContent>
                          <MessageHeader>Anda</MessageHeader>
                          <Bubble align="end" variant="default">
                            <BubbleContent>
                              Saat input [2, 4, 6], hasilnya 6 padahal seharusnya 12.
                            </BubbleContent>
                          </Bubble>
                        </MessageContent>
                      </Message>
                    </MessageScrollerItem>
                    <MessageScrollerItem messageId="m2">
                      <Message align="start">
                        <MessageAvatar className="size-8 text-xs font-medium">CT</MessageAvatar>
                        <MessageContent>
                          <MessageHeader>Tutor Debugging</MessageHeader>
                          <Trace>
                            <TraceLine>
                              <TraceIcon>
                                <CheckCircleIcon />
                              </TraceIcon>
                              <TraceTitle>
                                Memeriksa batas indeks perulangan pada baris 5
                              </TraceTitle>
                            </TraceLine>
                          </Trace>
                          <Bubble align="start" variant="secondary">
                            <BubbleContent>
                              Coba telusuri nilai indeks i saat elemen terakhir pada slice
                              seharusnya diproses.
                            </BubbleContent>
                          </Bubble>
                        </MessageContent>
                      </Message>
                    </MessageScrollerItem>
                  </MessageScrollerContent>
                </MessageScrollerViewport>
                <MessageScrollerButton />
              </MessageScroller>
            </MessageScrollerProvider>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}

const questionnaireItems = [
  { name: 'pu1', required: true, choices: [{ value: '5' }, { value: '6' }, { value: '7' }] }
]

export const TamQuestionnaireSample: Story = () => {
  const [submitted, setSubmitted] = React.useState(false)

  return (
    <div className="max-w-lg rounded-xl border p-4">
      <Questionnaire
        items={questionnaireItems}
        onSubmit={(event) => {
          event.preventDefault()
          setSubmitted(true)
        }}
      >
        <QuestionnaireProgress />
        <QuestionnaireItem name="pu1" required>
          <QuestionnaireTitle>
            Tutor membantu saya menemukan lokasi bug lebih terarah.
          </QuestionnaireTitle>
          <QuestionnaireDescription>
            Pilih satu skor pada skala persetujuan berikut.
          </QuestionnaireDescription>
          <QuestionnaireChoices>
            <QuestionnaireChoice value="5">
              <span>5: Agak Setuju</span>
              <QuestionnaireChoiceDescription>
                Membantu pada sebagian langkah.
              </QuestionnaireChoiceDescription>
            </QuestionnaireChoice>
            <QuestionnaireChoice value="6">
              <span>6: Setuju</span>
            </QuestionnaireChoice>
            <QuestionnaireChoice value="7">
              <span>7: Sangat Setuju</span>
            </QuestionnaireChoice>
          </QuestionnaireChoices>
        </QuestionnaireItem>
        <QuestionnaireActions>
          <QuestionnairePrevious />
          <QuestionnaireNext />
          <QuestionnaireSubmit />
        </QuestionnaireActions>
      </Questionnaire>
      {submitted && (
        <p className="mt-3 text-sm text-success">Respons kuesioner berhasil dikirim.</p>
      )}
    </div>
  )
}

const flashModels: ModelSelectorOption[] = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
  { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite' }
]

const proModels: ModelSelectorOption[] = [{ id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro' }]

const allModels: ModelSelectorOption[] = [...flashModels, ...proModels]

const effortOptions: ModelSelectorOption[] = [
  { id: 'low', name: 'Rendah' },
  { id: 'medium', name: 'Sedang' },
  { id: 'high', name: 'Tinggi' }
]

const initialTutorEntries = [
  {
    id: 't1',
    role: 'student' as const,
    text: 'Saat input `[2, 4, 6]`, fungsi `sumEven` mengembalikan `6` padahal seharusnya `12`.'
  },
  {
    id: 't2',
    role: 'assistant' as const,
    text: [
      'Perhatikan kondisi batas perulangan pada baris 5 (`i < len(nums)-1`).',
      '',
      '```go',
      'for i := 0; i < len(nums)-1; i++ {',
      '\tif nums[i]%2 == 0 {',
      '\t\ttotal += nums[i]',
      '\t}',
      '}',
      '```',
      '',
      'Apakah indeks terakhir ikut diperiksa saat panjang `nums` adalah `3`?'
    ].join('\n')
  }
]

export const ChatAndModelSelector: Story = () => {
  const [selectedModel, setSelectedModel] = React.useState('gemini-2.5-flash')
  const [selectedEffort, setSelectedEffort] = React.useState('medium')
  const [deepResearch, setDeepResearch] = React.useState(false)
  const [webSearch, setWebSearch] = React.useState(false)
  const [draft, setDraft] = React.useState('')
  const [isThinking, setIsThinking] = React.useState(false)
  const [messages, setMessages] = React.useState(initialTutorEntries)

  React.useEffect(() => {
    if (!isThinking) {
      return
    }
    const timer = setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: 'Bagus, cek apakah nilai batas akhir perulangan menghentikan iterasi satu langkah lebih awal.'
        }
      ])
      setIsThinking(false)
    }, 600)
    return () => clearTimeout(timer)
  }, [isThinking])

  const submitMessage = (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed || isThinking) {
      return
    }
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'student', text: trimmed }])
    setDraft('')
    setIsThinking(true)
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="h-[30rem]">
        <Chat>
          <ChatHeader>
            <div className="min-w-0">
              <ChatTitle>Tutor Debugging Go</ChatTitle>
              <ChatDescription>Pertemuan 1 · sum_even.go</ChatDescription>
            </div>
          </ChatHeader>

          <ChatMessages>
            {messages.length === 0 ? (
              <ChatEmpty>
                <ChatSuggestions>
                  <ChatSuggestion
                    onClick={() => setDraft('Mengapa elemen terakhir pada slice tidak terjumlah?')}
                  >
                    Mengapa elemen terakhir pada slice tidak terjumlah?
                  </ChatSuggestion>
                  <ChatSuggestion
                    onClick={() =>
                      setDraft('Apakah batas loop i < len(nums)-1 melewati indeks terakhir?')
                    }
                  >
                    Apakah batas loop i &lt; len(nums)-1 melewati indeks terakhir?
                  </ChatSuggestion>
                </ChatSuggestions>
              </ChatEmpty>
            ) : (
              messages.map((entry) => (
                <MessageScrollerItem key={entry.id} messageId={entry.id}>
                  <Message align={entry.role === 'student' ? 'end' : 'start'}>
                    {entry.role === 'assistant' && (
                      <MessageAvatar className="size-8 text-xs font-medium">CT</MessageAvatar>
                    )}
                    <MessageContent>
                      <MessageHeader>
                        {entry.role === 'student' ? 'Anda' : 'Tutor Debugging'}
                      </MessageHeader>
                      <Bubble
                        align={entry.role === 'student' ? 'end' : 'start'}
                        variant={entry.role === 'student' ? 'default' : 'secondary'}
                      >
                        <BubbleContent>
                          <CodeProse>{entry.text}</CodeProse>
                        </BubbleContent>
                      </Bubble>
                    </MessageContent>
                  </Message>
                </MessageScrollerItem>
              ))
            )}
            {isThinking && <ChatThinking />}
          </ChatMessages>

          <ChatComposer onSubmit={submitMessage}>
            <ChatComposerInput
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={isThinking}
              maxLength={4000}
            />
            <ChatComposerFooter>
              <ChatComposerTools>
                <ChatComposerMenu>
                  <ChatComposerMenuTrigger />
                  <ChatComposerMenuContent>
                    <ChatComposerMenuGroup>
                      <ChatComposerMenuItem
                        onClick={() =>
                          setDraft((prev) =>
                            prev ? `${prev}\n[Terlampir: sum_even.go]` : '[Terlampir: sum_even.go] '
                          )
                        }
                      >
                        <PaperclipIcon />
                        <span>Lampirkan Foto & Berkas</span>
                      </ChatComposerMenuItem>
                    </ChatComposerMenuGroup>
                    <ChatComposerMenuSeparator />
                    <ChatComposerMenuGroup>
                      <ChatComposerMenuCheckboxItem
                        checked={deepResearch}
                        onCheckedChange={(checked) => setDeepResearch(Boolean(checked))}
                      >
                        <BinocularsIcon />
                        <span>Analisis Mendalam</span>
                      </ChatComposerMenuCheckboxItem>
                      <ChatComposerMenuCheckboxItem
                        checked={webSearch}
                        onCheckedChange={(checked) => setWebSearch(Boolean(checked))}
                      >
                        <GlobeIcon />
                        <span>Pencarian Web</span>
                      </ChatComposerMenuCheckboxItem>
                    </ChatComposerMenuGroup>
                  </ChatComposerMenuContent>
                </ChatComposerMenu>

                <ModelSelector value={selectedModel} onValueChange={setSelectedModel}>
                  <ModelSelectorTrigger aria-label="Pilih model tutor">
                    <ModelSelectorValue models={allModels} />
                  </ModelSelectorTrigger>
                  <ModelSelectorContent side="top" align="start">
                    <ModelSelectorList>
                      <ModelSelectorGroup heading="Gemini Flash">
                        {flashModels.map((model) => (
                          <ModelSelectorItem key={model.id} value={model.id}>
                            <ModelSelectorName>{model.name}</ModelSelectorName>
                          </ModelSelectorItem>
                        ))}
                      </ModelSelectorGroup>
                      <ModelSelectorSeparator />
                      <ModelSelectorGroup heading="Gemini Pro">
                        {proModels.map((model) => (
                          <ModelSelectorItem key={model.id} value={model.id}>
                            <ModelSelectorName>{model.name}</ModelSelectorName>
                          </ModelSelectorItem>
                        ))}
                      </ModelSelectorGroup>
                    </ModelSelectorList>
                  </ModelSelectorContent>
                </ModelSelector>

                <ModelSelector value={selectedEffort} onValueChange={setSelectedEffort}>
                  <ModelSelectorTrigger prefix="Penalaran" aria-label="Pilih tingkat penalaran">
                    <ModelSelectorValue models={effortOptions} />
                  </ModelSelectorTrigger>
                  <ModelSelectorContent side="top" align="start" className="min-w-44">
                    <ModelSelectorList>
                      <ModelSelectorGroup heading="Tingkat Penalaran">
                        {effortOptions.map((option) => (
                          <ModelSelectorItem key={option.id} value={option.id}>
                            <ModelSelectorName>{option.name}</ModelSelectorName>
                          </ModelSelectorItem>
                        ))}
                      </ModelSelectorGroup>
                    </ModelSelectorList>
                  </ModelSelectorContent>
                </ModelSelector>
              </ChatComposerTools>

              <div className="flex items-center gap-2">
                <ChatComposerCounter count={draft.length} maxLength={4000} />
                <ChatComposerSubmit
                  isPending={isThinking}
                  disabled={!draft.trim() || draft.length > 4000}
                />
              </div>
            </ChatComposerFooter>
          </ChatComposer>
        </Chat>
      </div>
    </div>
  )
}

export const PreAndFormattedCode: Story = () => (
  <div className="flex max-w-3xl flex-col gap-6">
    <div className="flex flex-col gap-2">
      <p className="text-sm leading-relaxed text-foreground">
        Gunakan <InlineCode>InlineCode</InlineCode> untuk menyebut simbol seperti{' '}
        <InlineCode>sumEven(nums)</InlineCode> atau batas indeks{' '}
        <InlineCode>i &lt; len(nums)</InlineCode> di dalam paragraf.
      </p>
    </div>

    <Pre language="go" title="sum_even.go" lineNumbers>
      {sampleGoCode}
    </Pre>

    <Pre language="bash">{`bun run test:unit\nbun run build`}</Pre>

    <CodeProse>
      {[
        'Analisis singkat: pada Java, pemanggilan `list.get(list.size())` memicu `IndexOutOfBoundsException`.',
        '',
        '```java',
        'for (int i = 0; i < list.size(); i++) {',
        '  sum += list.get(i);',
        '}',
        '```'
      ].join('\n')}
    </CodeProse>
  </div>
)
