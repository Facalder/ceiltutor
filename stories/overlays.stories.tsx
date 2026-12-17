import * as React from 'react'
import type { Story } from '@ladle/react'
import { CaretDownIcon, MagnifyingGlassIcon } from '@phosphor-icons/react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuTrigger
} from '@/components/ui/context-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger
} from '@/components/ui/drawer'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger
} from '@/components/ui/popover'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger
} from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export default {
  title: 'UI / Overlay dan Menu'
}

export const ModalsAndPanels: Story = () => {
  const [commandOpen, setCommandOpen] = React.useState(false)

  return (
    <div className="flex flex-wrap gap-3">
      <Dialog>
        <DialogTrigger render={<Button />}>Buka Dialog</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Deskripsi Soal</DialogTitle>
            <DialogDescription>
              Perubahan deskripsi akan terlihat pada seluruh sesi baru mahasiswa.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter showCloseButton>
            <Button type="button">Simpan Perubahan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="destructive" />}>
          Bekukan Konfigurasi
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bekukan konfigurasi eksperimen?</AlertDialogTitle>
            <AlertDialogDescription>
              Setelah dibekukan, parameter prompt dan kebijakan tidak dapat diubah.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction variant="destructive">Ya, Bekukan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Sheet>
        <SheetTrigger render={<Button variant="outline" />}>Panel Kasus Uji</SheetTrigger>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Daftar Kasus Uji</SheetTitle>
            <SheetDescription>Ringkasan input, expected, dan actual output.</SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>

      <Drawer showSwipeHandle>
        <DrawerTrigger render={<Button variant="outline" />}>Buka Drawer</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Starter Code Cepat</DrawerTitle>
            <DrawerDescription>Tarik ke bawah untuk menutup panel cepat.</DrawerDescription>
          </DrawerHeader>
          <div className="px-4 text-sm text-muted-foreground">
            Cuplikan kode Go siap dirujuk sambil berdiskusi dengan tutor debugging.
          </div>
          <DrawerFooter>
            <DrawerClose render={<Button variant="outline" />}>Tutup</DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <Button variant="secondary" onClick={() => setCommandOpen(true)}>
        <MagnifyingGlassIcon data-icon="inline-start" />
        Palet Perintah
      </Button>

      <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
        <Command>
          <CommandInput placeholder="Cari halaman atau aksi…" />
          <CommandList>
            <CommandEmpty>Perintah tidak ditemukan.</CommandEmpty>
            <CommandGroup heading="Navigasi">
              <CommandItem onSelect={() => setCommandOpen(false)}>
                Buka Monitor Sesi Lab
              </CommandItem>
              <CommandItem onSelect={() => setCommandOpen(false)}>Buka Antrean Rating</CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </div>
  )
}

export const MenusAndPopovers: Story = () => (
  <div className="flex flex-wrap items-center gap-4">
    <Popover>
      <PopoverTrigger render={<Button variant="outline" />}>Akun Staf</PopoverTrigger>
      <PopoverContent>
        <PopoverHeader>
          <PopoverTitle>Peneliti Utama</PopoverTitle>
        </PopoverHeader>
        <p className="text-xs text-muted-foreground">Akses penuh konfigurasi dan ekspor RQ1.</p>
      </PopoverContent>
    </Popover>

    <Tooltip>
      <TooltipTrigger render={<Button variant="outline" />}>Info Pintasan</TooltipTrigger>
      <TooltipContent>Tekan angka 1, 2, atau 3 untuk memilih kelas rating</TooltipContent>
    </Tooltip>

    <HoverCard>
      <HoverCardTrigger render={<Button variant="link" />}>Pratinjau Soal</HoverCardTrigger>
      <HoverCardContent>
        <p className="text-sm font-medium">Off-by-one pada Slice</p>
        <p className="text-xs text-muted-foreground">Bahasa Go, durasi rekomendasi 15 menit.</p>
      </HoverCardContent>
    </HoverCard>

    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>
        Aksi Baris
        <CaretDownIcon data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Operasional</DropdownMenuLabel>
          <DropdownMenuItem>Buka Kunci Sesi</DropdownMenuItem>
          <DropdownMenuItem>Reset PIN</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive">Nonaktifkan Akun</DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>

    <ContextMenu>
      <ContextMenuTrigger className="rounded-xl border border-dashed px-4 py-2 text-sm text-muted-foreground">
        Klik kanan area ini untuk Context Menu
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuGroup>
          <ContextMenuItem>Salin Blind Code</ContextMenuItem>
          <ContextMenuItem>Tandai untuk Tinjauan</ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
  </div>
)
