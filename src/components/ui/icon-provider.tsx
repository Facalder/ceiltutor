'use client'

import * as React from 'react'
import { IconContext, type IconProps } from '@phosphor-icons/react'

const DEFAULT_ICON_CONTEXT: IconProps = {
  color: 'var(--primary)',
  size: '1em',
  weight: 'duotone',
  mirrored: false
}

function IconProvider({
  children,
  value = DEFAULT_ICON_CONTEXT
}: {
  children: React.ReactNode
  value?: IconProps
}) {
  return <IconContext.Provider value={value}>{children}</IconContext.Provider>
}

export { IconProvider, DEFAULT_ICON_CONTEXT }
