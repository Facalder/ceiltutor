'use client'

import { useEffect, useRef, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { mountGrainGradient, type GrainSettings } from './grain-gradient-webgl'

export interface GrainGradientProps {
  colorLight?: string
  colorMid?: string
  colorDark?: string
  angle?: number
  position?: number
  curve?: number
  softness?: number
  scale?: number
  grain?: number
  grainSize?: number
  seed?: number
  speed?: number
  className?: string
  style?: CSSProperties
}

export function GrainGradient({
  colorLight = '#dbeafe',
  colorMid = '#146ef5',
  colorDark = '#071529',
  angle = 0,
  position = 0,
  curve = 0.48,
  softness = 0.13,
  scale = 1,
  grain = 0.2,
  grainSize = 1,
  seed = 1,
  speed = 0.55,
  className,
  style
}: GrainGradientProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const updateRef = useRef<(() => void) | null>(null)
  const settings = useRef<GrainSettings>({
    colorLight,
    colorMid,
    colorDark,
    angle,
    position,
    curve,
    softness,
    scale,
    grain,
    grainSize,
    seed,
    speed
  })

  useEffect(() => {
    settings.current = {
      colorLight,
      colorMid,
      colorDark,
      angle,
      position,
      curve,
      softness,
      scale,
      grain,
      grainSize,
      seed,
      speed
    }
    updateRef.current?.()
  }, [
    colorLight,
    colorMid,
    colorDark,
    angle,
    position,
    curve,
    softness,
    scale,
    grain,
    grainSize,
    seed,
    speed
  ])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    return mountGrainGradient(canvas, settings, (refresh) => {
      updateRef.current = refresh
    })
  }, [])

  return (
    <div
      aria-hidden="true"
      data-slot="grain-gradient"
      className={cn('pointer-events-none relative h-full w-full overflow-hidden', className)}
      style={{
        background: `linear-gradient(${120 + angle}deg, ${colorMid} 0%, ${colorLight} 35%, ${colorDark} 75%)`,
        ...style
      }}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block size-full transition-opacity duration-300"
        style={{ opacity: 0 }}
      />
    </div>
  )
}
