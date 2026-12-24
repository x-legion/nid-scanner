import type { DecodeResponse } from '@/workers/barcode.worker'

let worker: Worker | null = null
let nextId = 1
const pending = new Map<
  number,
  { resolve: (res: DecodeResponse) => void; reject: (err: Error) => void }
>()

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('../workers/barcode.worker.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = (e: MessageEvent<DecodeResponse>) => {
      const handler = pending.get(e.data.id)
      if (handler) {
        pending.delete(e.data.id)
        handler.resolve(e.data)
      }
    }
    worker.onerror = (err) => {
      for (const [, h] of pending) {
        h.reject(new Error(err.message || 'Worker error'))
      }
      pending.clear()
    }
  }
  return worker
}

export function decodeImageData(imageData: ImageData): Promise<DecodeResponse> {
  const id = nextId++
  const w = getWorker()
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    w.postMessage({ id, imageData }, [imageData.data.buffer])
  })
}

function getScaledImageData(
  source: ImageBitmap | HTMLCanvasElement | HTMLVideoElement,
  srcW: number,
  srcH: number,
  scale: number,
  contrastBoost = false,
): ImageData {
  const w = Math.round(srcW * scale)
  const h = Math.round(srcH * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  if (contrastBoost) {
    ctx.filter = 'grayscale(100%) contrast(160%)'
  }
  ctx.drawImage(source, 0, 0, w, h)
  return ctx.getImageData(0, 0, w, h)
}

/**
 * Progressive multi-scale decoder for uploaded images.
 * Tries 1x -> 2x -> 4x -> 4x+contrast so low-res screenshots decode reliably.
 */
export async function decodeImageFile(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  try {
    const attempts: Array<{ scale: number; contrast: boolean }> = [
      { scale: 1, contrast: false },
      { scale: 2, contrast: false },
      { scale: 4, contrast: false },
      { scale: 4, contrast: true },
    ]

    for (const { scale, contrast } of attempts) {
      // Cap max dimension to 4200px to avoid mobile memory spikes
      if (bitmap.width * scale > 4200 || bitmap.height * scale > 4200) continue
      const imgData = getScaledImageData(
        bitmap,
        bitmap.width,
        bitmap.height,
        scale,
        contrast,
      )
      const res = await decodeImageData(imgData)
      if (res.success && res.text) {
        return res.text
      }
    }
    throw new Error('NO_BARCODE_FOUND')
  } finally {
    bitmap.close()
  }
}

export async function decodeVideoFrame(video: HTMLVideoElement): Promise<string | null> {
  if (video.readyState < 2 || video.videoWidth === 0) return null
  const imgData = getScaledImageData(
    video,
    video.videoWidth,
    video.videoHeight,
    1,
    false,
  )
  const res = await decodeImageData(imgData)
  return res.success && res.text ? res.text : null
}
