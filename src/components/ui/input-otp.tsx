'use client'

import * as React from 'react'
import { OTPInput, OTPInputContext, REGEXP_ONLY_DIGITS } from 'input-otp'
import { MinusIcon } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'

const InputOTPMaskContext = React.createContext(false)
const InputOTPGroupVariantContext = React.createContext<'connected' | 'separated'>('connected')

function InputOTP({
  className,
  containerClassName,
  masked = false,
  type,
  pushPasswordManagerStrategy,
  ...props
}: React.ComponentProps<typeof OTPInput> & {
  containerClassName?: string
  masked?: boolean
}) {
  return (
    <InputOTPMaskContext.Provider value={masked}>
      <OTPInput
        data-slot="input-otp"
        data-masked={masked || undefined}
        type={type ?? (masked ? 'password' : 'text')}
        translate="no"
        inputMode="numeric"
        pushPasswordManagerStrategy={pushPasswordManagerStrategy ?? (masked ? 'none' : undefined)}
        containerClassName={cn(
          'cn-input-otp flex items-center has-disabled:opacity-50',
          containerClassName
        )}
        spellCheck={false}
        className={cn('disabled:cursor-not-allowed', className)}
        {...props}
      />
    </InputOTPMaskContext.Provider>
  )
}

function InputOTPGroup({
  className,
  variant = 'connected',
  ...props
}: React.ComponentProps<'div'> & {
  variant?: 'connected' | 'separated'
}) {
  return (
    <InputOTPGroupVariantContext.Provider value={variant}>
      <div
        data-slot="input-otp-group"
        data-variant={variant}
        className={cn(
          'flex items-center',
          variant === 'connected'
            ? 'rounded-xl shadow-(--shadow-control) has-aria-invalid:border-destructive has-aria-invalid:ring-2 has-aria-invalid:ring-destructive/25'
            : 'w-full gap-1.5 sm:gap-2',
          className
        )}
        {...props}
      />
    </InputOTPGroupVariantContext.Provider>
  )
}

function InputOTPSlot({
  index,
  masked,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  index: number
  masked?: boolean
}) {
  const inputOTPContext = React.useContext(OTPInputContext)
  const inheritedMask = React.useContext(InputOTPMaskContext)
  const groupVariant = React.useContext(InputOTPGroupVariantContext)
  const isMasked = masked ?? inheritedMask
  const { char, hasFakeCaret, isActive } = inputOTPContext?.slots[index] ?? {}

  return (
    <div
      data-slot="input-otp-slot"
      data-active={isActive}
      data-masked={isMasked || undefined}
      className={cn(
        'relative flex items-center justify-center bg-surface font-mono text-base text-surface-foreground tabular-nums transition-[color,border-color,box-shadow,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none hover:border-foreground/20 aria-invalid:border-destructive data-[active=true]:z-10 data-[active=true]:border-ring data-[active=true]:ring-2 data-[active=true]:ring-ring/25 data-[active=true]:aria-invalid:border-destructive data-[active=true]:aria-invalid:ring-destructive/25 group-has-disabled:bg-control-disabled md:text-sm',
        groupVariant === 'separated'
          ? 'h-11 min-w-0 flex-1 rounded-xl border border-input shadow-(--shadow-control) aria-invalid:ring-2 aria-invalid:ring-destructive/25 md:h-8 pointer-coarse:h-11'
          : 'size-11 border-y border-r border-input first:rounded-l-xl first:border-l last:rounded-r-xl md:size-8 pointer-coarse:size-11',
        className
      )}
      {...props}
    >
      {char ? (
        isMasked ? (
          <span
            aria-hidden="true"
            data-slot="input-otp-mask-dot"
            className="size-1.5 rounded-full bg-foreground"
          />
        ) : (
          char
        )
      ) : null}
      {hasFakeCaret && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-4 w-px animate-caret-blink bg-foreground duration-1000" />
        </div>
      )}
    </div>
  )
}

function InputOTPSeparator({ ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="input-otp-separator"
      className="flex items-center [&_svg:not([class*='size-'])]:size-4"
      role="separator"
      {...props}
    >
      <MinusIcon aria-hidden="true" />
    </div>
  )
}

export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator, REGEXP_ONLY_DIGITS }
