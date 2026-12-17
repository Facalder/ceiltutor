import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const alertVariants = cva(
  "group/alert relative grid w-full min-w-0 items-start gap-y-1 rounded-xl border px-4 py-3.5 text-left text-sm has-data-[slot=alert-action]:grid-cols-[1fr_auto] has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-3.5 has-[>svg]:has-data-[slot=alert-action]:grid-cols-[auto_1fr_auto] [&:not(:has([data-slot=alert-description]))]:items-center [&:not(:has([data-slot=alert-description]))]:*:[svg]:mt-0 *:[svg]:col-start-1 *:[svg]:row-start-1 *:[svg]:mt-0.5 *:[svg]:shrink-0 *:[svg]:text-current *:[svg:not([class*='size-'])]:size-4.5",
  {
    variants: {
      variant: {
        default: 'border-border bg-card text-card-foreground',
        destructive: 'border-destructive/25 bg-destructive-surface text-destructive',
        success: 'border-success/25 bg-success/8 text-success',
        warning: 'border-warning/30 bg-warning/10 text-warning-text',
        info: 'border-info/25 bg-primary-tint/70 text-primary-tint-foreground'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
)

function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  const role = variant === 'destructive' ? 'alert' : 'status'
  return (
    <div
      data-slot="alert"
      role={role}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        'col-start-1 row-start-1 min-w-0 leading-snug font-medium group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground',
        className
      )}
      {...props}
    />
  )
}

function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        'col-start-1 min-w-0 text-sm leading-relaxed text-balance text-foreground/80 group-has-[>svg]/alert:col-start-2 md:text-pretty [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground [&_li+li]:mt-1 [&_p:not(:last-child)]:mb-2 [&_ul]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-4',
        className
      )}
      {...props}
    />
  )
}

function AlertAction({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-action"
      className={cn(
        'col-start-2 row-span-2 row-start-1 shrink-0 self-center justify-self-end pl-2 group-has-[>svg]/alert:col-start-3',
        className
      )}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription, AlertAction, alertVariants }
