'use client'

import { Tabs as TabsPrimitive } from '@base-ui/react/tabs'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

function Tabs({ className, orientation = 'horizontal', ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn('group/tabs flex gap-2 data-horizontal:flex-col', className)}
      {...props}
    />
  )
}

const tabsListVariants = cva(
  'group/tabs-list relative inline-flex w-fit items-center justify-center rounded-xl p-[3px] text-muted-foreground group-data-horizontal/tabs:min-h-11 md:group-data-horizontal/tabs:h-8 md:group-data-horizontal/tabs:min-h-8 pointer-coarse:group-data-horizontal/tabs:min-h-11 group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col data-[variant=line]:rounded-none',
  {
    variants: {
      variant: {
        default: 'border border-border bg-surface',
        line: 'gap-1 bg-transparent'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
)

function TabsList({
  className,
  variant = 'default',
  children,
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    >
      {children}
      <TabsIndicator variant={variant ?? 'default'} />
    </TabsPrimitive.List>
  )
}

const tabsIndicatorVariants = cva(
  'pointer-events-none absolute z-0 transition-[transform,width,height,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]',
  {
    variants: {
      variant: {
        default:
          'top-0 left-0 h-(--active-tab-height) w-(--active-tab-width) [transform:translate3d(var(--active-tab-left),var(--active-tab-top),0)] rounded-lg border border-border bg-popover shadow-(--shadow-control)',
        line: 'rounded-full bg-primary group-data-horizontal/tabs:bottom-0 group-data-horizontal/tabs:left-0 group-data-horizontal/tabs:h-0.5 group-data-horizontal/tabs:w-(--active-tab-width) group-data-horizontal/tabs:[transform:translateX(var(--active-tab-left))] group-data-vertical/tabs:top-0 group-data-vertical/tabs:right-0 group-data-vertical/tabs:h-(--active-tab-height) group-data-vertical/tabs:w-0.5 group-data-vertical/tabs:[transform:translateY(var(--active-tab-top))]'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
)

function TabsIndicator({
  className,
  variant = 'default',
  ...props
}: TabsPrimitive.Indicator.Props & VariantProps<typeof tabsIndicatorVariants>) {
  return (
    <TabsPrimitive.Indicator
      data-slot="tabs-indicator"
      className={cn(tabsIndicatorVariants({ variant }), className)}
      {...props}
    />
  )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "relative z-1 inline-flex min-h-11 flex-1 cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-[color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 has-data-[icon=inline-end]:pr-1 has-data-[icon=inline-start]:pl-1 aria-disabled:pointer-events-none aria-disabled:opacity-50 md:h-[calc(100%-1px)] md:min-h-0 md:px-1.5 md:py-0.5 pointer-coarse:min-h-11 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        'data-active:text-foreground group-has-[[data-slot=tabs-indicator][hidden]]/tabs-list:data-active:border-border group-has-[[data-slot=tabs-indicator][hidden]]/tabs-list:data-active:bg-popover group-data-[variant=line]/tabs-list:group-has-[[data-slot=tabs-indicator][hidden]]/tabs-list:data-active:border-transparent group-data-[variant=line]/tabs-list:group-has-[[data-slot=tabs-indicator][hidden]]/tabs-list:data-active:bg-transparent',
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn(
        'flex-1 text-sm outline-none transition-[opacity,transform] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)] data-starting-style:opacity-0 data-[activation-direction=right]:data-starting-style:translate-x-2 data-[activation-direction=left]:data-starting-style:-translate-x-2 data-[activation-direction=down]:data-starting-style:translate-y-2 data-[activation-direction=up]:data-starting-style:-translate-y-2',
        className
      )}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsIndicator, TabsTrigger, TabsContent, tabsListVariants }
