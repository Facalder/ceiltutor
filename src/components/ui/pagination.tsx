import * as React from 'react'
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react/ssr'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  getPaginationRange,
  PaginationBar,
  type PaginationBarProps,
  PaginationEllipsis,
  PaginationRowsPerPage,
  PaginationStatus
} from './pagination/pagination-bar'

function Pagination({ className, ...props }: React.ComponentProps<'nav'>) {
  return (
    <nav
      role="navigation"
      aria-label="Navigasi halaman"
      data-slot="pagination"
      className={cn('mx-auto flex w-full justify-center', className)}
      {...props}
    />
  )
}

function PaginationContent({ className, ...props }: React.ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="pagination-content"
      className={cn(
        'flex w-full flex-wrap items-center justify-between gap-1.5 sm:w-auto sm:justify-center sm:gap-1',
        className
      )}
      {...props}
    />
  )
}

function PaginationItem({ ...props }: React.ComponentProps<'li'>) {
  return <li data-slot="pagination-item" {...props} />
}

type PaginationLinkProps = {
  isActive?: boolean
} & Pick<React.ComponentProps<typeof Button>, 'size' | 'variant'> &
  React.ComponentProps<'a'>

function PaginationLink({
  className,
  isActive,
  size = 'icon',
  variant,
  ...props
}: PaginationLinkProps) {
  return (
    <Button
      variant={variant ?? (isActive ? 'outline' : 'ghost')}
      size={size}
      className={cn('tabular-nums', className)}
      nativeButton={false}
      render={
        <a
          aria-current={isActive ? 'page' : undefined}
          data-slot="pagination-link"
          data-active={isActive}
          {...props}
        />
      }
    />
  )
}

function PaginationPrevious({
  className,
  text = 'Sebelumnya',
  ...props
}: React.ComponentProps<typeof PaginationLink> & { text?: string }) {
  return (
    <PaginationLink
      aria-label="Halaman sebelumnya"
      size="default"
      variant="outline"
      className={cn('w-full sm:w-auto', className)}
      {...props}
    >
      <CaretLeftIcon
        color="var(--primary)"
        weight="duotone"
        data-icon="inline-start"
        aria-hidden="true"
      />
      <span>{text}</span>
    </PaginationLink>
  )
}

function PaginationNext({
  className,
  text = 'Berikutnya',
  ...props
}: React.ComponentProps<typeof PaginationLink> & { text?: string }) {
  return (
    <PaginationLink
      aria-label="Halaman berikutnya"
      size="default"
      variant="secondary"
      className={cn('w-full sm:w-auto', className)}
      {...props}
    >
      <span>{text}</span>
      <CaretRightIcon
        color="var(--primary)"
        weight="duotone"
        data-icon="inline-end"
        aria-hidden="true"
      />
    </PaginationLink>
  )
}

export {
  getPaginationRange,
  Pagination,
  PaginationBar,
  type PaginationBarProps,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationRowsPerPage,
  PaginationStatus
}
