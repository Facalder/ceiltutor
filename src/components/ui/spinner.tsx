import type { IconProps } from '@phosphor-icons/react'
import { SpinnerGapIcon } from '@phosphor-icons/react/ssr'
import { cn } from '@/lib/utils'

function Spinner({ className, weight = 'duotone', ...props }: IconProps) {
  return (
    <SpinnerGapIcon
      data-slot="spinner"
      role="status"
      aria-label="Memuat"
      weight={weight}
      className={cn('size-4 animate-spin', className)}
      {...props}
    />
  )
}

export { Spinner }
