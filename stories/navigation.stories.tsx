import * as React from 'react'
import type { Story } from '@ladle/react'
import { CaretDownIcon, GearIcon, HouseIcon } from '@phosphor-icons/react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from '@/components/ui/accordion'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  Menubar,
  MenubarContent,
  MenubarGroup,
  MenubarItem,
  MenubarMenu,
  MenubarTrigger
} from '@/components/ui/menubar'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger
} from '@/components/ui/navigation-menu'
import {
  Pagination,
  PaginationBar,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious
} from '@/components/ui/pagination'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger
} from '@/components/ui/sidebar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export default {
  title: 'UI / Navigasi dan Tata Letak'
}

export const TabsAndAccordions: Story = () => {
  const [openContext, setOpenContext] = React.useState(false)
  const [pageIndex, setPageIndex] = React.useState(0)
  const [pageSize, setPageSize] = React.useState(10)

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="#beranda">Konsol Admin</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Konfigurasi Eksperimen</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <Tabs defaultValue="code">
        <TabsList>
          <TabsTrigger value="code">Soal & Kode</TabsTrigger>
          <TabsTrigger value="chat">Tutor Chat</TabsTrigger>
        </TabsList>
        <TabsContent value="code" className="rounded-xl border p-3">
          Panel deskripsi bug, starter code, dan test case.
        </TabsContent>
        <TabsContent value="chat" className="rounded-xl border p-3">
          Panel percakapan bimbingan debugging bersama tutor.
        </TabsContent>
      </Tabs>

      <Accordion defaultValue={['item-1']}>
        <AccordionItem value="item-1">
          <AccordionTrigger>Aturan Pengumpulan Bukti Proses</AccordionTrigger>
          <AccordionContent>
            Setiap turn menyimpan teks masukan mahasiswa dan respons tutor secara append-only.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="item-2">
          <AccordionTrigger>Panduan Blind Rating</AccordionTrigger>
          <AccordionContent>
            Rater menilai kesesuaian petunjuk tanpa mengetahui grup eksperimen peserta.
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <Collapsible open={openContext} onOpenChange={setOpenContext}>
        <CollapsibleTrigger render={<Button variant="outline" size="sm" />}>
          Detail Konteks Soal
          <CaretDownIcon data-icon="inline-end" />
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-2 rounded-xl border p-3 text-sm text-muted-foreground">
          Fungsi pencarian biner mengembalikan indeks -1 saat panjang slice berjumlah genap.
        </CollapsibleContent>
      </Collapsible>

      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious href="#prev" onClick={(event) => event.preventDefault()} />
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href="#1" isActive onClick={(event) => event.preventDefault()}>
              1
            </PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href="#2" onClick={(event) => event.preventDefault()}>
              2
            </PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
          <PaginationItem>
            <PaginationLink href="#10" onClick={(event) => event.preventDefault()}>
              10
            </PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationNext href="#next" onClick={(event) => event.preventDefault()} />
          </PaginationItem>
        </PaginationContent>
      </Pagination>

      <PaginationBar
        pageIndex={pageIndex}
        pageCount={10}
        totalRows={100}
        pageSize={pageSize}
        selectedCount={1}
        onPageChange={setPageIndex}
        onPageSizeChange={(nextSize) => {
          setPageSize(nextSize)
          setPageIndex(0)
        }}
      />
    </div>
  )
}

export const MenusAndSidebarShell: Story = () => (
  <div className="flex flex-col gap-6">
    <div className="flex flex-wrap items-center gap-4">
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger>Sesi</MenubarTrigger>
          <MenubarContent>
            <MenubarGroup>
              <MenubarItem>Buka Gerbang Lab</MenubarItem>
              <MenubarItem>Buat OTP Baru</MenubarItem>
            </MenubarGroup>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>

      <NavigationMenu>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuTrigger>Dokumentasi</NavigationMenuTrigger>
            <NavigationMenuContent>
              <NavigationMenuLink href="#protokol">Protokol Eksperimen</NavigationMenuLink>
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    </div>

    <div className="relative h-72 overflow-hidden rounded-xl border">
      <SidebarProvider className="min-h-full">
        <Sidebar collapsible="icon">
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Operasional Lab</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive tooltip="Monitor Lab">
                      <HouseIcon />
                      <span>Monitor Lab</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton tooltip="Konfigurasi">
                      <GearIcon />
                      <span>Konfigurasi</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>
        <SidebarInset className="p-4">
          <div className="flex items-center gap-2">
            <SidebarTrigger />
            <span className="text-sm font-medium">Area Konten Utama</span>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  </div>
)
