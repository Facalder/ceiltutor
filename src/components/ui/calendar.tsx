'use client'

import * as React from 'react'
import { CaretDownIcon, CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { DayPicker, getDefaultClassNames, type DayButton, type Locale } from 'react-day-picker'
import { id as idLocale } from 'react-day-picker/locale'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function CalendarRoot({
  className,
  rootRef,
  ...props
}: React.ComponentProps<'div'> & {
  rootRef?: React.Ref<HTMLDivElement>
}) {
  return <div data-slot="calendar" ref={rootRef} className={cn(className)} {...props} />
}

function CalendarChevron({
  className,
  orientation,
  ...props
}: React.ComponentProps<'svg'> & {
  orientation?: 'left' | 'right' | 'up' | 'down'
}) {
  if (orientation === 'left') {
    return <CaretLeftIcon aria-hidden="true" className={cn('size-4', className)} {...props} />
  }

  if (orientation === 'right') {
    return <CaretRightIcon aria-hidden="true" className={cn('size-4', className)} {...props} />
  }

  return <CaretDownIcon aria-hidden="true" className={cn('size-3.5', className)} {...props} />
}

function CalendarWeekNumber({ children, ...props }: React.ComponentProps<'td'>) {
  return (
    <td {...props}>
      <div className="flex size-(--cell-size) items-center justify-center text-center tabular-nums">
        {children}
      </div>
    </td>
  )
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  locale,
  ...props
}: React.ComponentProps<typeof DayButton> & { locale?: Partial<Locale> }) {
  const defaultClassNames = getDefaultClassNames()
  const ref = React.useRef<HTMLButtonElement>(null)

  React.useEffect(() => {
    if (modifiers.focused) {
      ref.current?.focus()
    }
  }, [modifiers.focused])

  return (
    <Button
      ref={ref}
      variant="ghost"
      size="icon"
      data-day={day.date.toLocaleDateString(locale?.code ?? 'id-ID')}
      data-selected-single={
        modifiers.selected &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle
      }
      data-range-start={modifiers.range_start}
      data-range-end={modifiers.range_end}
      data-range-middle={modifiers.range_middle}
      className={cn(
        'press-feedback relative isolate z-10 flex aspect-square size-auto min-h-8 w-full min-w-8 flex-col gap-0.5 rounded-(--cell-radius) border-0 leading-none font-normal tabular-nums select-none after:absolute after:inset-0 pointer-coarse:after:-inset-1 before:pointer-events-none before:absolute before:bottom-1 before:left-1/2 before:size-1 before:-translate-x-1/2 before:rounded-full before:opacity-0 sm:min-w-(--cell-size) md:size-auto pointer-coarse:size-auto group-data-today/day:not-data-[selected=true]:bg-primary-tint/70 group-data-today/day:not-data-[selected=true]:font-semibold group-data-today/day:not-data-[selected=true]:text-primary-tint-foreground group-data-today/day:before:opacity-100 group-data-today/day:not-data-[selected=true]:before:bg-primary group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:border-ring group-data-[focused=true]/day:ring-2 group-data-[focused=true]/day:ring-ring/25 hover:bg-accent hover:text-accent-foreground data-[range-end=true]:rounded-(--cell-radius) data-[range-end=true]:bg-primary data-[range-end=true]:font-semibold data-[range-end=true]:text-primary-foreground data-[range-end=true]:before:bg-primary-foreground data-[range-end=true]:hover:bg-primary/90 data-[range-end=true]:hover:text-primary-foreground data-[range-middle=true]:rounded-none data-[range-middle=true]:bg-primary-tint data-[range-middle=true]:text-primary-tint-foreground data-[range-middle=true]:before:bg-primary data-[range-middle=true]:hover:bg-primary/15 data-[range-start=true]:rounded-(--cell-radius) data-[range-start=true]:bg-primary data-[range-start=true]:font-semibold data-[range-start=true]:text-primary-foreground data-[range-start=true]:before:bg-primary-foreground data-[range-start=true]:hover:bg-primary/90 data-[range-start=true]:hover:text-primary-foreground data-[selected-single=true]:bg-primary data-[selected-single=true]:font-semibold data-[selected-single=true]:text-primary-foreground data-[selected-single=true]:before:bg-primary-foreground data-[selected-single=true]:hover:bg-primary/90 data-[selected-single=true]:hover:text-primary-foreground [&>span]:text-[0.8125rem] [&>span]:opacity-70',
        defaultClassNames.day,
        className
      )}
      {...props}
    />
  )
}

function CalendarTodayFooter({ onSelectToday }: { onSelectToday: () => void }) {
  return (
    <div className="mt-2.5 flex items-center justify-end border-t border-divider pt-2">
      <Button type="button" variant="ghost" size="sm" onClick={onSelectToday}>
        Hari Ini
      </Button>
    </div>
  )
}

export type CalendarProps = React.ComponentProps<typeof DayPicker> & {
  buttonVariant?: React.ComponentProps<typeof Button>['variant']
  showTodayButton?: boolean
  onSelectToday?: () => void
}

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = 'label',
  buttonVariant = 'ghost',
  locale = idLocale,
  formatters,
  components,
  month,
  defaultMonth,
  onMonthChange,
  footer,
  showTodayButton = false,
  onSelectToday,
  ...props
}: CalendarProps) {
  const defaultClassNames = getDefaultClassNames()
  const [uncontrolledMonth, setUncontrolledMonth] = React.useState<Date | undefined>(defaultMonth)
  const isMonthControlled = month !== undefined
  const resolvedMonth = isMonthControlled ? month : uncontrolledMonth

  const handleMonthChange = (nextMonth: Date) => {
    if (!isMonthControlled) {
      setUncontrolledMonth(nextMonth)
    }
    onMonthChange?.(nextMonth)
  }

  const handleJumpToday = () => {
    const today = new Date()
    handleMonthChange(today)
    onSelectToday?.()
  }

  const resolvedFooter =
    footer ??
    (showTodayButton ? <CalendarTodayFooter onSelectToday={handleJumpToday} /> : undefined)

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn(
        'group/calendar w-fit max-w-full rounded-xl border border-border bg-card p-2.5 text-card-foreground shadow-xs select-none [--cell-radius:var(--radius-lg)] [--cell-size:2rem] min-[375px]:[--cell-size:2.375rem] in-data-[slot=card-content]:border-0 in-data-[slot=card-content]:bg-transparent in-data-[slot=card-content]:p-0 in-data-[slot=card-content]:shadow-none in-data-[slot=drawer-content]:border-0 in-data-[slot=drawer-content]:bg-transparent in-data-[slot=drawer-content]:p-0 in-data-[slot=drawer-content]:shadow-none in-data-[slot=popover-content]:border-0 in-data-[slot=popover-content]:bg-transparent in-data-[slot=popover-content]:p-0 in-data-[slot=popover-content]:shadow-none sm:p-3 md:[--cell-size:--spacing(9)]',
        String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
        String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
        className
      )}
      captionLayout={captionLayout}
      locale={locale}
      month={resolvedMonth}
      defaultMonth={defaultMonth}
      onMonthChange={handleMonthChange}
      footer={resolvedFooter}
      formatters={{
        formatMonthDropdown: (date) =>
          date.toLocaleString(locale?.code ?? 'id-ID', { month: 'short' }),
        ...formatters
      }}
      classNames={{
        root: cn('w-fit max-w-full', defaultClassNames.root),
        months: cn('relative flex flex-col gap-5 md:flex-row', defaultClassNames.months),
        month: cn('flex w-full min-w-0 flex-col gap-3', defaultClassNames.month),
        nav: cn(
          'pointer-events-none absolute inset-x-0 top-0 z-10 flex h-(--cell-size) w-full items-center justify-between gap-1',
          defaultClassNames.nav
        ),
        button_previous: cn(
          buttonVariants({ variant: buttonVariant }),
          'press-feedback pointer-events-auto size-(--cell-size) rounded-lg p-0 select-none aria-disabled:pointer-events-none aria-disabled:opacity-40 md:size-8 pointer-coarse:size-(--cell-size)',
          defaultClassNames.button_previous
        ),
        button_next: cn(
          buttonVariants({ variant: buttonVariant }),
          'press-feedback pointer-events-auto size-(--cell-size) rounded-lg p-0 select-none aria-disabled:pointer-events-none aria-disabled:opacity-40 md:size-8 pointer-coarse:size-(--cell-size)',
          defaultClassNames.button_next
        ),
        month_caption: cn(
          'flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)',
          defaultClassNames.month_caption
        ),
        dropdowns: cn(
          'flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm font-medium',
          defaultClassNames.dropdowns
        ),
        dropdown_root: cn(
          'press-feedback relative inline-flex h-8 items-center rounded-lg border border-input bg-surface px-2.5 text-sm font-medium text-surface-foreground shadow-(--shadow-control) transition-[color,border-color,box-shadow,background-color] duration-140 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-foreground/20 hover:bg-control-hover has-[select:focus-visible]:border-ring has-[select:focus-visible]:ring-2 has-[select:focus-visible]:ring-ring/25 has-data-disabled:pointer-events-none has-data-disabled:opacity-50 md:h-7',
          defaultClassNames.dropdown_root
        ),
        dropdown: cn(
          'absolute inset-0 cursor-pointer bg-popover text-popover-foreground opacity-0',
          defaultClassNames.dropdown
        ),
        caption_label: cn(
          'select-none',
          captionLayout === 'label'
            ? 'text-sm font-semibold tracking-[-0.01em] text-foreground'
            : 'flex items-center gap-1 text-sm font-medium [&>svg]:size-3.5 [&>svg]:text-muted-foreground',
          defaultClassNames.caption_label
        ),
        month_grid: cn('w-full border-collapse', defaultClassNames.month_grid),
        weekdays: cn('flex', defaultClassNames.weekdays),
        weekday: cn(
          'flex-1 rounded-(--cell-radius) pb-1 text-center text-[0.8125rem] font-medium text-muted-foreground select-none',
          defaultClassNames.weekday
        ),
        week: cn('mt-1 flex w-full', defaultClassNames.week),
        week_number_header: cn('w-(--cell-size) select-none', defaultClassNames.week_number_header),
        week_number: cn(
          'text-[0.8125rem] text-muted-foreground tabular-nums select-none',
          defaultClassNames.week_number
        ),
        day: cn(
          'group/day relative aspect-square h-full w-full flex-1 rounded-(--cell-radius) p-0 text-center select-none [&:last-child[data-selected=true]_button]:rounded-r-(--cell-radius)',
          props.showWeekNumber
            ? '[&:nth-child(2)[data-selected=true]_button]:rounded-l-(--cell-radius)'
            : '[&:first-child[data-selected=true]_button]:rounded-l-(--cell-radius)',
          defaultClassNames.day
        ),
        range_start: cn(
          'relative isolate z-0 rounded-l-(--cell-radius) bg-primary-tint',
          defaultClassNames.range_start
        ),
        range_middle: cn('rounded-none bg-primary-tint', defaultClassNames.range_middle),
        range_end: cn(
          'relative isolate z-0 rounded-r-(--cell-radius) bg-primary-tint',
          defaultClassNames.range_end
        ),
        today: cn('rounded-(--cell-radius)', defaultClassNames.today),
        outside: cn(
          'text-muted-foreground/65 aria-selected:text-muted-foreground',
          defaultClassNames.outside
        ),
        disabled: cn('text-muted-foreground opacity-40', defaultClassNames.disabled),
        hidden: cn('invisible', defaultClassNames.hidden),
        ...classNames
      }}
      components={{
        Root: CalendarRoot,
        Chevron: CalendarChevron,
        DayButton: CalendarDayButton,
        WeekNumber: CalendarWeekNumber,
        ...components
      }}
      {...props}
    />
  )
}

export { Calendar, CalendarDayButton }
