import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Camera,
  Check,
  Copy,
  Download,
  FileImage,
  Flashlight,
  Info,
  Languages,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react'
import { decodeImageFile, decodeVideoFrame } from '@/lib/decoderClient'
import { parseBangladeshNid, type Lang, type ParsedNid } from '@/lib/nidParser'
import { FingerprintCanvas } from '@/components/FingerprintCanvas'

const COPY = {
  bn: {
    title: 'এনআইডি স্ক্যানার',
    subtitle: 'আপনার স্মার্ট এনআইডির পেছনের বারকোডে কী তথ্য আছে তা নিজেই দেখুন',
    privacyBadge: '১০০% অফলাইন ও নিরাপদ — কোনো তথ্য সার্ভারে যায় না',
    scanCamera: 'ক্যামেরা দিয়ে স্ক্যান করুন',
    uploadImage: 'ছবি বা স্ক্রিনশট আপলোড করুন',
    dropHint: 'ছবি এখানে ছেড়ে দিন অথবা Ctrl+V দিয়ে পেস্ট করুন',
    scanning: 'বারকোড খোঁজা হচ্ছে...',
    processing: 'ছবি বিশ্লেষণ করা হচ্ছে...',
    torch: 'ফ্ল্যাশলাইট',
    closeCamera: 'বন্ধ করুন',
    cameraHint: 'এনআইডি কার্ডের পেছনের বারকোডটি ফ্রেমের ভেতরে রাখুন',
    noBarcode: 'বারকোডটি পড়া যায়নি। অনুগ্রহ করে আরও স্পষ্ট ছবি দিন বা আলো বাড়ান।',
    cameraError: 'ক্যামেরা চালু করা যায়নি। অনুগ্রহ করে অনুমতি দিন অথবা ছবি আপলোড করুন।',
    resultTitle: 'আপনার এনআইডিতে সংরক্ষিত তথ্য',
    copyJson: 'JSON কপি',
    downloadJson: 'ডাউনলোড',
    clearData: 'তথ্য মুছুন',
    rawToggle: 'মূল বারকোড ডেটা দেখুন',
    copied: 'কপি হয়েছে',
    catIdentity: 'ব্যক্তিগত পরিচয়',
    catAdmin: 'প্রশাসনিক ও ঠিকানা কোড',
    catSecurity: 'নিরাপত্তা ও ডিজিটাল স্বাক্ষর',
    awarenessTitle: 'কেন এটি গুরুত্বপূর্ণ?',
    awarenessBody:
      'আপনার স্মার্ট এনআইডির পেছনের বারকোডে ডিজিটাল স্বাক্ষরসহ সব তথ্য থাকে। জাল কার্ডে অনেক সময় সামনের লেখা বদলানো হয়, কিন্তু বারকোডের তথ্য বদলানো যায় না।',
    oldNidWarningTitle: 'নিরাপত্তা ঝুঁকি: আপনার পুরাতন এনআইডিতে আঙুলের ছাপ রয়েছে!',
    oldNidWarningBody:
      'এই পুরাতন এনআইডি বারকোডে আপনার আঙুলের ছাপের বায়োমেট্রিক কোড (<FP>) এনক্রিপশন ছাড়াই সংরক্ষিত আছে। যে কেউ কার্ডের পেছনের ছবি তুলে এটি পড়তে পারে। নিরাপত্তার জন্য দ্রুত স্মার্ট এনআইডি (Smart Card) সংগ্রহ করুন এবং পুরাতন কার্ডের পেছনের ছবি শেয়ার করা থেকে বিরত থাকুন।',
  },
  en: {
    title: 'NID Scanner',
    subtitle: 'See exactly what data is stored inside your Smart NID barcode',
    privacyBadge: '100% Offline & Private — Nothing leaves your device',
    scanCamera: 'Scan with Camera',
    uploadImage: 'Upload Photo / Screenshot',
    dropHint: 'Drop an image here or paste with Ctrl+V',
    scanning: 'Looking for PDF417 barcode...',
    processing: 'Analyzing image...',
    torch: 'Flashlight',
    closeCamera: 'Close',
    cameraHint: 'Align the barcode on the back of your NID inside the frame',
    noBarcode: 'Could not read the barcode. Try a clearer photo or better lighting.',
    cameraError: 'Could not access camera. Please allow permission or upload a photo.',
    resultTitle: 'Data Inside Your NID',
    copyJson: 'Copy JSON',
    downloadJson: 'Download',
    clearData: 'Clear Data',
    rawToggle: 'View Raw Barcode Payload',
    copied: 'Copied',
    catIdentity: 'Personal Identity',
    catAdmin: 'Administrative & Location Codes',
    catSecurity: 'Security & Digital Signature',
    awarenessTitle: 'Why does this matter?',
    awarenessBody:
      'The PDF417 barcode on the back of your Smart NID holds digitally signed data. Forged cards often alter printed text, but cannot forge the signed barcode.',
    oldNidWarningTitle: 'Security Risk: Your Old NID Exposes Your Fingerprint!',
    oldNidWarningBody:
      'This old laminated NID stores your unencrypted fingerprint biometric template (<FP>) directly inside the barcode. Anyone who photographs the back of your card can extract it. For your safety, upgrade to a Smart NID as soon as possible and avoid sharing photos of the back of this card.',
  },
} as const

export function App() {
  const [lang, setLang] = useState<Lang>('bn')
  const [parsed, setParsed] = useState<ParsedNid | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [torchOn, setTorchOn] = useState(false)
  const [hasTorch, setHasTorch] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [showRaw, setShowRaw] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)

  const t = COPY[lang]

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    setCameraOpen(false)
    setTorchOn(false)
    setHasTorch(false)
  }, [])

  const handleFile = useCallback(
    async (file: File) => {
      setError(null)
      setIsProcessing(true)
      try {
        const text = await decodeImageFile(file)
        setParsed(parseBangladeshNid(text))
      } catch {
        setError(t.noBarcode)
      } finally {
        setIsProcessing(false)
      }
    },
    [t.noBarcode],
  )

  const startCamera = async () => {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      })
      streamRef.current = stream
      setCameraOpen(true)

      const track = stream.getVideoTracks()[0]
      const caps = track.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean }
      if (caps?.torch) setHasTorch(true)

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.play().catch(() => {})
        }
      })
    } catch {
      setError(t.cameraError)
    }
  }

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track) return
    const next = !torchOn
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      })
      setTorchOn(next)
    } catch {
      // Ignore if device rejects torch constraint
    }
  }

  // Camera scan loop
  useEffect(() => {
    if (!cameraOpen) return
    let active = true
    let lastAttempt = 0

    const loop = async (now: number) => {
      if (!active) return
      if (now - lastAttempt > 350 && videoRef.current) {
        lastAttempt = now
        const text = await decodeVideoFrame(videoRef.current)
        if (text && active) {
          setParsed(parseBangladeshNid(text))
          stopCamera()
          return
        }
      }
      rafRef.current = requestAnimationFrame(loop)
    }

    rafRef.current = requestAnimationFrame(loop)
    return () => {
      active = false
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [cameraOpen, stopCamera])

  // Clipboard paste support
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) =>
        i.type.startsWith('image/'),
      )
      const file = item?.getAsFile()
      if (file) handleFile(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [handleFile])

  useEffect(() => () => stopCamera(), [stopCamera])

  const copyText = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 1500)
  }

  const downloadJson = () => {
    if (!parsed) return
    const blob = new Blob([JSON.stringify(parsed, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nid-${parsed.summary.smartNid ?? 'data'}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div
      className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        const file = e.dataTransfer.files?.[0]
        if (file) handleFile(file)
      }}
    >
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <span className="font-semibold tracking-tight text-zinc-50">{t.title}</span>
          </div>
          <button
            type="button"
            onClick={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 active:scale-95 transition"
          >
            <Languages className="h-3.5 w-3.5 text-emerald-400" />
            {lang === 'bn' ? 'English' : 'বাংলা'}
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 space-y-6">
        {/* Privacy Trust Banner */}
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
          <Lock className="h-4 w-4 shrink-0" />
          <span>{t.privacyBadge}</span>
        </div>

        {/* Hero / Actions */}
        {!parsed && !cameraOpen && (
          <section className="space-y-5">
            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-white">{t.title}</h1>
              <p className="text-sm text-zinc-400 leading-relaxed">{t.subtitle}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={startCamera}
                disabled={isProcessing}
                className="flex items-center justify-center gap-2.5 rounded-2xl bg-emerald-500 px-5 py-4 font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 active:scale-[0.98] transition disabled:opacity-50"
              >
                <Camera className="h-5 w-5" />
                {t.scanCamera}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessing}
                className="flex items-center justify-center gap-2.5 rounded-2xl border border-zinc-800 bg-zinc-900 px-5 py-4 font-semibold text-zinc-100 hover:bg-zinc-800 active:scale-[0.98] transition disabled:opacity-50"
              >
                {isProcessing ? (
                  <RefreshCw className="h-5 w-5 animate-spin text-emerald-400" />
                ) : (
                  <FileImage className="h-5 w-5 text-emerald-400" />
                )}
                {isProcessing ? t.processing : t.uploadImage}
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleFile(file)
                e.target.value = ''
              }}
            />

            <p className="text-center text-xs text-zinc-500">{t.dropHint}</p>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
              >
                {error}
              </div>
            )}

            {/* Public Awareness Card */}
            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
                <Info className="h-4 w-4 text-emerald-400" />
                {t.awarenessTitle}
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">{t.awarenessBody}</p>
            </div>
          </section>
        )}

        {/* Live Camera Viewfinder */}
        {cameraOpen && (
          <section className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-black aspect-[4/3]">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {/* Viewfinder guide */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6">
                <div className="w-full max-w-sm h-24 rounded-xl border-2 border-emerald-400/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
                <p className="mt-4 rounded-full bg-black/70 px-3 py-1 text-xs text-zinc-200">
                  {t.cameraHint}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              {hasTorch ? (
                <button
                  type="button"
                  onClick={toggleTorch}
                  className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition ${
                    torchOn
                      ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-200'
                  }`}
                >
                  <Flashlight className="h-4 w-4" />
                  {t.torch}
                </button>
              ) : (
                <div className="flex-1 text-xs text-zinc-400">{t.scanning}</div>
              )}

              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
                {t.closeCamera}
              </button>
            </div>
          </section>
        )}

        {/* Decoded Results */}
        {parsed && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-white">{t.resultTitle}</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText('json', JSON.stringify(parsed, null, 2))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  {copiedKey === 'json' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedKey === 'json' ? t.copied : t.copyJson}
                </button>
                <button
                  type="button"
                  onClick={downloadJson}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.downloadJson}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setParsed(null)
                    setError(null)
                    setShowRaw(false)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t.clearData}
                </button>
              </div>
            </div>

            {parsed.cardType === 'old' && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-amber-200"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-amber-300">{t.oldNidWarningTitle}</h3>
                  <p className="text-xs leading-relaxed text-amber-200/90">
                    {t.oldNidWarningBody}
                  </p>
                </div>
              </div>
            )}

            {parsed.fmrData && parsed.fmrData.minutiae.length > 0 && (
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                    {lang === 'bn'
                      ? `বারকোড থেকে প্রাপ্ত আঙুলের ছাপ (${parsed.fmrData.minutiae.length}টি পয়েন্ট)`
                      : `Extracted Fingerprint (${parsed.fmrData.minutiae.length} Minutiae)`}
                  </h3>
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                    ISO 19794-2 FMR
                  </span>
                </div>
                <FingerprintCanvas data={parsed.fmrData} />
              </div>
            )}

            {(['identity', 'admin', 'security'] as const).map((cat) => {
              const items = parsed.fields.filter((f) => f.category === cat)
              if (items.length === 0) return null
              const catTitle =
                cat === 'identity'
                  ? t.catIdentity
                  : cat === 'admin'
                    ? t.catAdmin
                    : t.catSecurity

              return (
                <div key={cat} className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    {catTitle}
                  </h3>
                  <div className="divide-y divide-zinc-800/80 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/60">
                    {items.map((field) => (
                      <div
                        key={field.key}
                        className="flex items-start justify-between gap-3 p-3.5"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-emerald-400">
                              {field.key}
                            </span>
                            <span className="text-xs font-medium text-zinc-300">
                              {field.label[lang]}
                            </span>
                          </div>
                          <p className="break-all font-mono text-sm font-semibold text-white">
                            {field.formattedValue}
                          </p>
                          <p className="text-xs text-zinc-400">{field.description[lang]}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(field.key, field.formattedValue)}
                          aria-label={`Copy ${field.label[lang]}`}
                          className="shrink-0 rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-zinc-400 hover:text-white"
                        >
                          {copiedKey === field.key ? (
                            <Check className="h-4 w-4 text-emerald-400" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}

            {/* Raw Payload */}
            <div>
              <button
                type="button"
                onClick={() => setShowRaw((s) => !s)}
                className="text-xs font-medium text-zinc-400 underline underline-offset-4 hover:text-zinc-200"
              >
                {t.rawToggle}
              </button>
              {showRaw && (
                <pre className="mt-2 overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900 p-3 font-mono text-xs text-zinc-300">
                  {parsed.raw}
                </pre>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

export default App
