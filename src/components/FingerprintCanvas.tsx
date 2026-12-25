import { useEffect, useRef } from 'react'
import type { FmrData } from '@/lib/nidParser'

interface Props {
  data: FmrData
}

/**
 * Renders an ISO/IEC 19794-2 FMR fingerprint minutiae template as a visual
 * fingerprint ridge-flow + minutiae map on an HTML5 Canvas.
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

    // Draw subtle fingerprint oval mask & synthetic ridge arcs driven by minutiae angles
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(w / 2, h / 2, w * 0.42, h * 0.45, 0, 0, Math.PI * 2)
    ctx.clip()

    // Base ridge flow lines
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.22)'
    ctx.lineWidth = 1.4
    for (let r = 12; r < w * 0.9; r += 6) {
      ctx.beginPath()
      ctx.ellipse(w / 2, h * 0.52, r * 0.65, r * 0.85, 0, 0, Math.PI * 2)
      ctx.stroke()
    }

    // Local ridge segments oriented by each minutia's actual angle
    for (const m of data.minutiae) {
      const px = m.x * scaleX
      const py = m.y * scaleY
      const rad = (m.angleDeg * Math.PI) / 180

      ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)'
      ctx.lineWidth = 1.6
      for (let offset = -4; offset <= 4; offset += 4) {
        const ox = -Math.sin(rad) * offset
        const oy = Math.cos(rad) * offset
        ctx.beginPath()
        ctx.moveTo(px + ox - Math.cos(rad) * 8, py + oy - Math.sin(rad) * 8)
        ctx.lineTo(px + ox + Math.cos(rad) * 8, py + oy + Math.sin(rad) * 8)
        ctx.stroke()
      }

      // Minutia marker
      ctx.fillStyle = m.type === 'bifurcation' ? '#fbbf24' : '#34d399'
      ctx.beginPath()
      ctx.arc(px, py, 2.3, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.restore()

    // Subtle border
    ctx.strokeStyle = 'rgba(63, 63, 70, 0.7)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(w / 2, h / 2, w * 0.42, h * 0.45, 0, 0, Math.PI * 2)
    ctx.stroke()
  }, [data])

  return (
    <canvas
      ref={canvasRef}
      className="mx-auto block rounded-xl border border-zinc-800 bg-zinc-950"
      aria-label={`Reconstructed fingerprint with ${data.minutiae.length} minutiae points`}
    />
  )
}
