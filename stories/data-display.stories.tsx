import type { Story } from '@ladle/react'
import { CodeIcon, LockIcon } from '@phosphor-icons/react'
import { AspectRatio } from '@/components/ui/aspect-ratio'
import { Avatar, AvatarBadge, AvatarFallback, AvatarGroup } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { DirectionProvider } from '@/components/ui/direction'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle
} from '@/components/ui/item'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { Progress, ProgressLabel, ProgressValue } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { Button } from '@/components/ui/button'

export default {
  title: 'UI / Tampilan Data'
}

export const BadgesAndStatuses: Story = () => (
  <div className="flex flex-col gap-4">
    <div className="flex flex-wrap items-center gap-2.5">
      <Badge variant="status" dot="success">
        Aktif
      </Badge>
      <Badge variant="status" dot="warning">
        Terkunci
      </Badge>
      <Badge variant="status" dot="info">
        Berlangsung
      </Badge>
      <Badge variant="status" dot="destructive">
        Kedaluwarsa
      </Badge>
      <Badge variant="status" dot="neutral">
        Selesai
      </Badge>
    </div>
    <div className="flex flex-wrap items-center gap-2.5">
      <Badge>Utama</Badge>
      <Badge variant="secondary">Go 1.24</Badge>
      <Badge variant="success">Tersinkron</Badge>
      <Badge variant="warning">Perlu Tinjau</Badge>
      <Badge variant="info">Pertemuan 1</Badge>
      <Badge variant="destructive">Ditolak</Badge>
      <Badge variant="outline">
        <LockIcon data-icon="inline-start" />
        Frozen
      </Badge>
    </div>
  </div>
)

export const CardsAndItems: Story = () => (
  <DirectionProvider direction="ltr">
    <div className="grid max-w-4xl gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Paket Soal Pertemuan 1</CardTitle>
          <CardDescription>Bahasa Go dengan 4 kasus uji otomatis.</CardDescription>
          <CardAction>
            <Badge variant="info">Go</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <Progress value={75}>
            <ProgressLabel>Progres Kasus Uji</ProgressLabel>
            <ProgressValue />
          </Progress>
          <div className="flex items-center justify-between gap-2">
            <AvatarGroup>
              <Avatar>
                <AvatarFallback>R1</AvatarFallback>
              </Avatar>
              <Avatar>
                <AvatarFallback>R2</AvatarFallback>
                <AvatarBadge />
              </Avatar>
            </AvatarGroup>
            <KbdGroup>
              <Kbd>Ctrl</Kbd>
              <Kbd>B</Kbd>
            </KbdGroup>
          </div>
        </CardContent>
        <CardFooter className="justify-between">
          <span className="text-xs text-muted-foreground tabular-nums">Batas pesan: 4000</span>
          <Button size="sm">Buka Sesi</Button>
        </CardFooter>
      </Card>

      <div className="flex flex-col gap-4">
        <ItemGroup>
          <Item variant="outline">
            <ItemMedia variant="icon">
              <CodeIcon />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>Null Pointer pada Linked List</ItemTitle>
              <ItemDescription>Java 21 dengan 3 unit test gagal pada edge case.</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button variant="outline" size="sm">
                Tinjau
              </Button>
            </ItemActions>
          </Item>
          <ItemSeparator />
          <Item variant="muted">
            <ItemContent>
              <ItemTitle>Status Memuat Sesi</ItemTitle>
              <ItemDescription>
                <span className="inline-flex items-center gap-2">
                  <Spinner />
                  Memuat daftar kasus uji…
                </span>
              </ItemDescription>
            </ItemContent>
          </Item>
        </ItemGroup>

        <AspectRatio ratio={16 / 5} className="rounded-xl border bg-muted/40 p-3">
          <div className="flex h-full flex-col justify-center gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </AspectRatio>
      </div>
    </div>
  </DirectionProvider>
)
