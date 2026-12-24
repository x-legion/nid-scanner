import { readBarcodes, type ReaderOptions } from 'zxing-wasm/reader'

export interface DecodeRequest {
  id: number
  imageData: ImageData
}

export interface DecodeResponse {
  id: number
  success: boolean
  text?: string
  format?: string
  error?: string
}

self.onmessage = async (event: MessageEvent<DecodeRequest>) => {
  const { id, imageData } = event.data

  try {
    const options: ReaderOptions = {
      formats: ['PDF417', 'CompactPDF417', 'MicroPDF417'],
      tryHarder: true,
      tryRotate: true,
      tryInvert: true,
      tryDenoise: true,
      maxNumberOfSymbols: 1,
    }

    const results = await readBarcodes(imageData, options)
    const match = results.find((r) => r.text && r.text.length > 0)

    const response: DecodeResponse = {
      id,
      success: true,
      text: match?.text,
      format: match?.format,
    }
    self.postMessage(response)
  } catch (err) {
    const response: DecodeResponse = {
      id,
      success: false,
      error: err instanceof Error ? err.message : String(err),
    }
    self.postMessage(response)
  }
}
