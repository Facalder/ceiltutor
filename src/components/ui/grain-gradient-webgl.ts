export interface GrainSettings {
  colorLight: string
  colorMid: string
  colorDark: string
  angle: number
  position: number
  curve: number
  softness: number
  scale: number
  grain: number
  grainSize: number
  seed: number
  speed: number
}

const VERTEX_SHADER = `attribute vec2 a_position;
void main() { gl_Position = vec4(a_position, 0., 1.); }`

const FRAGMENT_SHADER = `precision highp float;
uniform vec2 u_resolution;
uniform float u_ratio, u_angle, u_position, u_curve, u_softness, u_scale;
uniform float u_grain, u_grainSize, u_seed, u_time;
uniform vec3 u_light, u_mid, u_dark;
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  uv.y = 1. - uv.y;
  vec2 p = uv - .5;
  float aspect = u_resolution.x / u_resolution.y;
  p.x *= aspect;
  float c = cos(u_angle), s = sin(u_angle);
  p = mat2(c, -s, s, c) * p;
  p.x /= aspect;
  p = p / u_scale + .5;
  float breath = sin(u_time * .52);
  float undertow = sin(u_time * .31);
  float bend = u_curve + sin(u_time * .52 - .7) * .12;
  float edge = .32 + bend * pow(1. - p.y, 2.) + u_position
    + breath * .115 + undertow * .035;
  float distanceToEdge = p.x - edge
    + sin(p.y * 4. + u_time * .38) * .035;
  float diffusion = u_softness * (1. + breath * .28);
  float shadow = smoothstep(-diffusion, diffusion * .45, distanceToEdge);
  vec2 lightCenter = vec2(.04 + breath * .13, .04 + undertow * .16);
  vec2 lightUV = (p - lightCenter) * vec2(1.9, 1.7);
  float mint = exp(-dot(lightUV, lightUV));
  vec3 light = mix(u_light, u_mid, mint * (.66 + breath * .1));
  vec3 color = mix(light, u_mid * (.68 + breath * .035),
    smoothstep(-diffusion * 1.8, .02, distanceToEdge));
  color = mix(color, u_dark, shadow);
  vec2 grainUV = floor(gl_FragCoord.xy / (u_ratio * u_grainSize));
  float noise = hash(grainUV + mod(u_seed, 1000.) * 13.7) - .5;
  color += noise * u_grain * mix(.48, .32, shadow);
  gl_FragColor = vec4(clamp(color, 0., 1.), 1.);
}`

const UNIFORM_NAMES = [
  'resolution',
  'ratio',
  'angle',
  'position',
  'curve',
  'softness',
  'scale',
  'grain',
  'grainSize',
  'seed',
  'time',
  'light',
  'mid',
  'dark'
] as const

type UniformName = (typeof UNIFORM_NAMES)[number]

export function parseHexRgb(value: string, fallback: string): [number, number, number] {
  let clean = /^#([\da-f]{3}|[\da-f]{6})$/i.test(value) ? value.slice(1) : fallback.slice(1)
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((part) => part + part)
      .join('')
  }
  return [
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255
  ]
}

export function clampFinite(value: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
}

export function mountGrainGradient(
  canvas: HTMLCanvasElement,
  settingsRef: { readonly current: GrainSettings },
  onRegisterRefresh: (refresh: (() => void) | null) => void
): () => void {
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    preserveDrawingBuffer: true
  })
  if (!gl) {
    return () => {}
  }

  let dispose = () => {}

  const initialize = () => {
    const shaders: WebGLShader[] = []
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)
      if (!shader) {
        return null
      }
      shaders.push(shader)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null
    }

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER)
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
    const program = gl.createProgram()
    const buffer = gl.createBuffer()

    const release = () => {
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      shaders.forEach((shader) => gl.deleteShader(shader))
    }

    if (!vs || !fs || !program || !buffer) {
      release()
      return
    }

    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      release()
      return
    }

    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const attribute = gl.getAttribLocation(program, 'a_position')
    gl.enableVertexAttribArray(attribute)
    gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0)

    const uniforms = Object.fromEntries(
      UNIFORM_NAMES.map((name) => [name, gl.getUniformLocation(program, `u_${name}`)])
    ) as Record<UniformName, WebGLUniformLocation | null>

    const scalar = (name: UniformName, value: number) => gl.uniform1f(uniforms[name], value)
    const motion =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null

    let visible = true
    let frame = 0
    let previous = 0
    let elapsed = 0
    let ratio = 1

    const draw = (now: number) => {
      frame = 0
      const config = settingsRef.current
      const rate = clampFinite(config.speed, 0, 2, 0.55)
      const reducedMotion = motion?.matches ?? false
      if (previous && !reducedMotion) {
        elapsed += Math.min((now - previous) / 1000, 0.05) * rate
      }
      previous = now

      gl.uniform2f(uniforms.resolution, canvas.width, canvas.height)
      scalar('ratio', ratio)
      scalar('time', elapsed)
      scalar('angle', (clampFinite(config.angle, -360, 360, 0) * Math.PI) / 180)
      scalar('position', clampFinite(config.position, -1, 1, 0))
      scalar('curve', clampFinite(config.curve, -1, 1, 0.48))
      scalar('softness', clampFinite(config.softness, 0.01, 1, 0.13))
      scalar('scale', clampFinite(config.scale, 0.25, 3, 1))
      scalar('grain', clampFinite(config.grain, 0, 1, 0.2))
      scalar('grainSize', clampFinite(config.grainSize, 0.5, 4, 1))
      scalar('seed', clampFinite(config.seed, 0, 100000, 1))
      gl.uniform3fv(uniforms.light, parseHexRgb(config.colorLight, '#dbeafe'))
      gl.uniform3fv(uniforms.mid, parseHexRgb(config.colorMid, '#146ef5'))
      gl.uniform3fv(uniforms.dark, parseHexRgb(config.colorDark, '#071529'))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      canvas.style.opacity = '1'

      if (rate > 0 && !reducedMotion && visible && !document.hidden) {
        frame = requestAnimationFrame(draw)
      }
    }

    const refresh = () => {
      cancelAnimationFrame(frame)
      previous = 0
      if (visible && !document.hidden) {
        frame = requestAnimationFrame(draw)
      }
    }

    const resize = () => {
      ratio = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio))
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio))
      gl.viewport(0, 0, canvas.width, canvas.height)
      refresh()
    }

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    observer?.observe(canvas)

    const intersection =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(([entry]) => {
            visible = entry?.isIntersecting ?? false
            refresh()
          })
        : null
    intersection?.observe(canvas)

    document.addEventListener('visibilitychange', refresh)
    motion?.addEventListener('change', refresh)
    onRegisterRefresh(refresh)
    resize()

    dispose = () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      intersection?.disconnect()
      document.removeEventListener('visibilitychange', refresh)
      motion?.removeEventListener('change', refresh)
      onRegisterRefresh(null)
      release()
    }
  }

  const lost = (event: Event) => {
    event.preventDefault()
    dispose()
    canvas.style.opacity = '0'
  }

  const restored = () => initialize()
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', restored)
  initialize()

  return () => {
    dispose()
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', restored)
  }
}
