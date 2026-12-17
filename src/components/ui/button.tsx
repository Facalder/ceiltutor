import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-xl border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-[transform,opacity,background-color,border-color,color,box-shadow] duration-140 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none select-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 active:not-aria-[haspopup]:not-disabled:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/25 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        outline:
          'border-input bg-surface text-surface-foreground shadow-(--shadow-control) hover:border-foreground/20 hover:bg-control-hover aria-expanded:bg-control-hover',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground aria-expanded:bg-secondary aria-expanded:text-secondary-foreground',
        ghost:
          'hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent aria-expanded:text-accent-foreground',
        destructive:
          'bg-destructive-surface text-destructive hover:bg-destructive/25 focus-visible:border-destructive/40 focus-visible:ring-destructive/25',
        link: 'text-info underline-offset-4 hover:underline'
      },
      size: {
        default:
          'h-11 gap-1.5 px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 md:h-8 md:px-2.5 md:has-data-[icon=inline-end]:pr-2 md:has-data-[icon=inline-start]:pl-2 pointer-coarse:h-11',
        xs: "h-6 gap-1 rounded-lg px-2 text-xs in-data-[slot=button-group]:rounded-xl has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 after:absolute after:-inset-3 md:after:hidden pointer-coarse:after:block [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 gap-1 rounded-xl px-2.5 text-[0.8125rem] in-data-[slot=button-group]:rounded-xl has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 after:absolute after:-inset-1.5 md:h-7 md:after:hidden pointer-coarse:h-9 pointer-coarse:after:block [&_svg:not([class*='size-'])]:size-3.5",
        lg: 'h-11 gap-1.5 px-3.5 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 md:h-9 md:px-3 pointer-coarse:h-11',
        icon: 'size-11 md:size-8 pointer-coarse:size-11',
        'icon-xs':
          "size-6 rounded-lg in-data-[slot=button-group]:rounded-xl after:absolute after:-inset-3 md:after:hidden pointer-coarse:after:block [&_svg:not([class*='size-'])]:size-3",
        'icon-sm':
          'size-9 rounded-xl in-data-[slot=button-group]:rounded-xl after:absolute after:-inset-1.5 md:size-7 md:after:hidden pointer-coarse:size-9 pointer-coarse:after:block',
        'icon-lg': 'size-11 md:size-9 pointer-coarse:size-11'
      }
    },
    defaultVariants: {
      variant: 'default',
      size: 'default'
    }
  }
)

function Button({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
