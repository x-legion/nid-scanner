import { useEffect, useRef } from 'react'
import type { FmrData } from '@/lib/nidParser'

interface Props {
  data: FmrData
}

/**
 * Reconstructs a realistic human fingerprint ridge pattern from ISO/IEC 19794-2
 * FMR minutiae using a 2θ Inverse-Distance-Weighted (IDW) orientation field
 * and streamline ridge tracing.
 */
export function FingerprintCanvas({ data }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = 260
    const h = 320
    canvas.width = w
    canvas.height = h

    ctx.fillStyle = '#09090b'
    ctx.fillRect(0, 0, w, h)

    const scaleX = w / data.width
    const scaleY = h / data.height

    const pts = data.minutiae.map((m) => ({
      x: m.x * scaleX,
      y: m.y * scaleY,
      rad: (m.angleDeg * Math.PI) / 180,
    }))

    // Interpolate ridge orientation θ(x, y) using 2θ IDW
    const getAngle = (x: number, y: number): number => {
      let sumCos = 0
      let sumSin = 0
      for (let i = 0; i < pts.length; i++) {
        const dx = x - pts[i].x
        const dy = y - pts[i].y
        const d2 = dx * dx + dy * dy + 120
        const weight = 1 / d2
        sumCos += weight * Math.cos(2 * pts[i].rad)
        sumSin += weight * Math.sin(2 * pts[i].rad)
      }
      return 0.5 * Math.atan2(sumSin, sumCos)
    }

    const cx = w / 2
    const cy = h / 2
    const rx = w * 0.42
    const ry = h * 0.46

    const insideOval = (x: number, y: number) => {
      const nx = (x - cx) / rx
      const ny = (y - cy) / ry
      return nx * nx + ny * ny <= 1
    }

    ctx.save()
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.clip()

    // Trace continuous organic ridge streamlines
    const step = 3
    const maxSteps = 26
    const spacing = 6.5
    ctx.strokeStyle = 'rgba(228, 228, 231, 0.82)'
    ctx.lineWidth = 2.1
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    for (let gy = cy - ry + 6; gy <= cy + ry - 6; gy += spacing) {
      for (let gx = cx - rx + 6; gx <= cx + rx - 6; gx += spacing * 2.2) {
        const jitterX = gx + ((Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453) % 1) * 3
        const jitterY = gy + ((Math.cos(gx * 39.346 + gy * 11.135) * 43758.5453) % 1) * 3
        if (!insideOval(jitterX, jitterY)) continue

        ctx.beginPath()
        let x = jitterX
        let y = jitterY
        ctx.moveTo(x, y)

        let prevAngle = getAngle(x, y)
        for (let s = 0; s < maxSteps; s++) {
          let angle = getAngle(x, y)
          // Keep direction consistent (avoid 180° flips)
          if (Math.cos(angle - prevAngle) < 0) angle += Math.PI
          prevAngle = angle

          x += Math.cos(angle) * step
          y += Math.sin(angle) * step
          if (!insideOval(x, y)) break
          ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
    }

    ctx.restore()

    // Subtle fingerprint outer rim
    ctx.strokeStyle = 'rgba(63, 63, 70, 0.6)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    ctx.stroke()
  }, [data])

  return (
    <canvas
      ref={canvasRef}
      className="mx-auto block rounded-xl border border-zinc-800 bg-zinc-950"
      aria-label={`Reconstructed human fingerprint from ${data.minutiae.length} minutiae points`}
    />
  )
}
