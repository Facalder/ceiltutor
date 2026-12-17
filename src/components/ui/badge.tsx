import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-lg border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow] focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/25 [&>svg]:pointer-events-none [&>svg]:size-3!',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground [a]:hover:bg-primary/90',
        secondary: 'bg-secondary text-secondary-foreground [a]:hover:bg-accent',
        status:
          'border-border bg-surface text-surface-foreground [a]:hover:border-foreground/20 [a]:hover:bg-control-hover',
        success: 'border-success/25 bg-success/12 text-success [a]:hover:bg-success/20',
        warning: 'border-warning/35 bg-warning/18 text-warning-text [a]:hover:bg-warning/28',
        info: 'border-info/25 bg-primary-tint text-primary-tint-foreground [a]:hover:bg-primary-tint/80',
        destructive:
          'border-destructive/25 bg-destructive-surface text-destructive focus-visible:ring-destructive/25 [a]:hover:bg-destructive/25',
        outline:
          'border-border bg-control text-foreground [a]:hover:bg-accent [a]:hover:text-accent-foreground',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        link: 'text-info underline-offset-4 hover:underline'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
)

export type BadgeDotTone = 'neutral' | 'success' | 'warning' | 'info' | 'destructive'

const DOT_TONE_CLASS: Record<BadgeDotTone, string> = {
  neutral: 'bg-muted-foreground',
  success: 'bg-success',
  warning: 'bg-warning',
  info: 'bg-info',
  destructive: 'bg-destructive'
}

function resolveBadgeDotClass(dot?: boolean | BadgeDotTone): string | null {
  if (!dot) {
    return null
  }
  if (dot === true) {
    return 'bg-current'
  }
  return DOT_TONE_CLASS[dot]
}

function Badge({
  className,
  variant = 'default',
  dot,
  render,
  children,
  ...props
}: useRender.ComponentProps<'span'> &
  VariantProps<typeof badgeVariants> & {
    dot?: boolean | BadgeDotTone
  }) {
  const dotColorClass = resolveBadgeDotClass(dot)
  const content = dotColorClass ? (
    <>
      <span
        aria-hidden="true"
        data-slot="badge-dot"
        className={cn('size-1.5 shrink-0 rounded-full', dotColorClass)}
      />
      {children}
    </>
  ) : (
    children
  )

  return useRender({
    defaultTagName: 'span',
    props: mergeProps<'span'>(
      {
        className: cn(badgeVariants({ variant }), dotColorClass && 'pl-1.5', className),
        children: content
      },
      props
    ),
    render,
    state: {
      slot: 'badge',
      variant
    }
  })
}

export { Badge, badgeVariants }
