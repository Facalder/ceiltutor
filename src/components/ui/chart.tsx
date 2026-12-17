'use client'

import * as React from 'react'
import * as RechartsPrimitive from 'recharts'
import { cn } from '@/lib/utils'
import { CHART_THEMES, ChartContext, type ChartConfig } from './chart/chart-context'
import {
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent
} from './chart/chart-tooltip'

const INITIAL_DIMENSION = { width: 320, height: 200 } as const
const SAFE_COLOR_PATTERN =
  /^(#[0-9a-fA-F]{3,8}|var\(--[a-zA-Z0-9_-]+\)|(?:oklch|oklab|rgb|rgba|hsl|hsla|color-mix)\([^;{}<>]+\)|[a-zA-Z]{3,24})$/

function isSafeCssColor(value: string): boolean {
  const trimmed = value.trim()
  if (trimmed.includes('url(') || trimmed.includes('expression(')) {
    return false
  }
  return SAFE_COLOR_PATTERN.test(trimmed)
}

function ChartContainer({
  id,
  className,
  children,
  config,
  initialDimension = INITIAL_DIMENSION,
  ...props
}: React.ComponentProps<'div'> & {
  config: ChartConfig
  children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>['children']
  initialDimension?: {
    width: number
    height: number
  }
}) {
  const uniqueId = React.useId()
  const chartId = `chart-${(id ?? uniqueId).replace(/[^a-zA-Z0-9_-]/g, '')}`

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        data-slot="chart"
        data-chart={chartId}
        className={cn(
          "flex aspect-video min-w-0 justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-hidden [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border [&_.recharts-sector]:outline-hidden [&_.recharts-sector[stroke='#fff']]:stroke-transparent [&_.recharts-surface]:outline-hidden",
          className
        )}
        {...props}
      >
        <ChartStyle id={chartId} config={config} />
        <RechartsPrimitive.ResponsiveContainer initialDimension={initialDimension}>
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  )
}

function ChartStyle({ id, config }: { id: string; config: ChartConfig }) {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '')
  const colorConfig = Object.entries(config).filter(
    ([, entryConfig]) => entryConfig.theme ?? entryConfig.color
  )

  if (!colorConfig.length || !safeId) {
    return null
  }

  const cssText = Object.entries(CHART_THEMES)
    .map(([theme, prefix]) => {
      const rules = colorConfig
        .map(([key, itemConfig]) => {
          const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '')
          const rawColor =
            itemConfig.theme?.[theme as keyof typeof itemConfig.theme] ?? itemConfig.color
          if (!safeKey || !rawColor || !isSafeCssColor(rawColor)) {
            return null
          }
          return `  --color-${safeKey}: ${rawColor.trim()};`
        })
        .filter(Boolean)
        .join('\n')

      return rules ? `${prefix} [data-chart=${safeId}] {\n${rules}\n}` : ''
    })
    .filter(Boolean)
    .join('\n')

  if (!cssText) {
    return null
  }

  return <style dangerouslySetInnerHTML={{ __html: cssText }} />
}

export {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  ChartStyle,
  type ChartConfig
}
