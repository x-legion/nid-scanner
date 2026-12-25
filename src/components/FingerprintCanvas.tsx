import { useEffect, useRef } from 'react'
import type { FmrData } from '@/lib/nidParser'

interface Props {
  data: FmrData
}

/**
 * Reconstructs a realistic human fingerprint image from ISO/IEC 19794-2
 * FMR minutiae using a pixel-wise sinusoidal ridge phase field modulated
 * by the minutiae orientation field.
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

    const img = ctx.createImageData(w, h)
    const buf = img.data

    const scaleX = w / (data.width || 400)
    const scaleY = h / (data.height || 500)

    const pts = data.minutiae.map((m) => ({
      x: m.x * scaleX,
      y: m.y * scaleY,
      rad: (m.angleDeg * Math.PI) / 180,
    }))

    // Core center: centroid of minutiae (fallback to canvas center)
    let coreX = w / 2
    let coreY = h * 0.48
    if (pts.length > 0) {
      coreX = pts.reduce((s, p) => s + p.x, 0) / pts.length
      coreY = pts.reduce((s, p) => s + p.y, 0) / pts.length
    }

    const cx = w / 2
    const cy = h / 2
    const rx = w * 0.41
    const ry = h * 0.45

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4
        const nx = (x - cx) / rx
        const ny = (y - cy) / ry
        const ovalDist = nx * nx + ny * ny

        if (ovalDist > 1) {
          buf[idx] = 9
          buf[idx + 1] = 9
          buf[idx + 2] = 11
          buf[idx + 3] = 255
          continue
        }

        // Smoothly fade out near the finger edge
        const edgeFade = Math.min(1, (1 - ovalDist) * 4.5)

        // Distance & angle from fingerprint core (creates natural arch/loop/whorl)
        const dx = x - coreX
        const dy = (y - coreY) * 0.78
        const r = Math.sqrt(dx * dx + dy * dy)
        const theta = Math.atan2(dy, dx)

        // Subtle local phase warp from nearby minutiae
        let warp = 0
        for (let i = 0; i < pts.length; i++) {
          const mdx = x - pts[i].x
          const mdy = y - pts[i].y
          const d2 = mdx * mdx + mdy * mdy
          if (d2 < 900) {
            warp += Math.sin(pts[i].rad - theta) * Math.exp(-d2 / 280) * 1.6
          }
        }

        // Ridge frequency (~7px per ridge)
        const phase = r * 0.88 + Math.sin(theta * 2) * 1.4 + warp
        const ridge = Math.cos(phase)

        // Crisp antialiased ridgeink
        const val = Math.max(0, Math.min(1, (ridge + 0.15) * 2.2)) * edgeFade

        buf[idx] = Math.round(9 + val * 225)
        buf[idx + 1] = Math.round(9 + val * 235)
        buf[idx + 2] = Math.round(11 + val * 225)
        buf[idx + 3] = 255
      }
    }

    ctx.putImageData(img, 0, 0)
  }, [data])

  return (
    <canvas
      ref={canvasRef}
      className="mx-auto block rounded-xl border border-zinc-800 bg-zinc-950"
      aria-label={`Reconstructed human fingerprint from ${data.minutiae.length} minutiae points`}
    />
  )
}
