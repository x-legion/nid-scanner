export type Lang = 'bn' | 'en'

export interface NidField {
  key: string
  rawValue: string
  formattedValue: string
  label: { en: string; bn: string }
  description: { en: string; bn: string }
  category: 'identity' | 'admin' | 'security'
}

export interface FmrMinutia {
  x: number
  y: number
  angleDeg: number
  type: 'ending' | 'bifurcation' | 'other'
  quality: number
}

export interface FmrData {
  width: number
  height: number
  minutiae: FmrMinutia[]
}

export interface ParsedNid {
  cardType: 'smart' | 'old'
  raw: string
  fields: NidField[]
  fmrData?: FmrData
  summary: {
    name?: string
    smartNid?: string
    oldNid?: string
    dob?: string
    issueDate?: string
  }
}

const FIELD_META: Record<
  string,
  {
    label: { en: string; bn: string }
    description: { en: string; bn: string }
    category: 'identity' | 'admin' | 'security'
    format?: (v: string) => string
  }
> = {
  NM: {
    label: { en: 'Full Name', bn: 'পূর্ণ নাম' },
    description: {
      en: 'Cardholder’s official name as registered with the Election Commission.',
      bn: 'নির্বাচন কমিশনে নিবন্ধিত কার্ডধারীর পূর্ণ নাম।',
    },
    category: 'identity',
  },
  NW: {
    label: { en: 'Smart NID Number (10-digit)', bn: 'স্মার্ট এনআইডি নম্বর (১০ সংখ্যা)' },
    description: {
      en: 'Primary 10-digit national identity number used for banking, SIM, and govt services.',
      bn: 'ব্যাংকিং, সিম রেজিস্ট্রেশন ও সরকারি সেবার জন্য ব্যবহৃত মূল ১০ সংখ্যার নম্বর।',
    },
    category: 'identity',
  },
  OL: {
    label: { en: 'Legacy NID Number (17-digit)', bn: 'পুরাতন এনআইডি নম্বর (১৭ সংখ্যা)' },
    description: {
      en: 'Older 17-digit NID (starts with birth year + district code). Links to legacy records.',
      bn: 'জন্মসাল ও জেলা কোডসহ পুরাতন ১৭ সংখ্যার এনআইডি নম্বর।',
    },
    category: 'identity',
  },
  BR: {
    label: { en: 'Date of Birth', bn: 'জন্ম তারিখ' },
    description: {
      en: 'Official date of birth encoded in the barcode.',
      bn: 'বারকোডে সংরক্ষিত আপনার জন্ম তারিখ।',
    },
    category: 'identity',
    format: formatYyyymmdd,
  },
  DT: {
    label: { en: 'Card Issue Date', bn: 'কার্ড প্রদানের তারিখ' },
    description: {
      en: 'Date when this Smart NID card was issued.',
      bn: 'এই স্মার্ট এনআইডি কার্ডটি ইস্যু করার তারিখ।',
    },
    category: 'admin',
    format: formatYyyymmdd,
  },
  PE: {
    label: { en: 'Permanent Address Code', bn: 'স্থায়ী ঠিকানার কোড' },
    description: {
      en: 'Internal Election Commission code for your permanent upazila/ward.',
      bn: 'আপনার স্থায়ী ঠিকানার (উপজেলা/ওয়ার্ড) নির্বাচন কমিশন কোড।',
    },
    category: 'admin',
  },
  PR: {
    label: { en: 'Present Address Code', bn: 'বর্তমান ঠিকানার কোড' },
    description: {
      en: 'Internal Election Commission code for your present upazila/ward.',
      bn: 'আপনার বর্তমান ঠিকানার (উপজেলা/ওয়ার্ড) নির্বাচন কমিশন কোড।',
    },
    category: 'admin',
  },
  VA: {
    label: { en: 'Voter Area Code', bn: 'ভোটার এলাকা কোড' },
    description: {
      en: 'Polling station / voter area identifier.',
      bn: 'আপনার নির্ধারিত ভোটকেন্দ্র বা ভোটার এলাকার কোড।',
    },
    category: 'admin',
  },
  PK: {
    label: { en: 'Signing Key ID', bn: 'ডিজিটাল কী আইডি' },
    description: {
      en: 'Identifies which Election Commission public key verifies this card.',
      bn: 'কার্ডটি যাচাই করার জন্য নির্বাচন কমিশনের পাবলিক কী আইডি।',
    },
    category: 'security',
  },
  SG: {
    label: { en: 'Digital Signature', bn: 'ডিজিটাল স্বাক্ষর' },
    description: {
      en: 'Cryptographic signature proving the barcode data has not been tampered with.',
      bn: 'বারকোডের তথ্য আসল ও অপরিবর্তিত আছে তা প্রমাণ করার নিরাপত্তা স্বাক্ষর।',
    },
    category: 'security',
  },
  CH: {
    label: { en: 'Integrity Checksum', bn: 'চেকসাম (নিরাপত্তা কোড)' },
    description: {
      en: 'Error-detection code ensuring the barcode was read accurately.',
      bn: 'বারকোডটি সঠিকভাবে পড়া হয়েছে কিনা তা নিশ্চিত করার কোড।',
    },
    category: 'security',
  },
}

function formatYyyymmdd(v: string): string {
  if (/^\d{8}$/.test(v)) {
    return `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`
  }
  return v
}

export function parseBangladeshNid(rawText: string): ParsedNid {
  // Detect Old Laminated NID XML-like format (<pin>...</pin><name>...</name><DOB>...)
  if (/<pin>|<name>|<DOB>/i.test(rawText)) {
    return parseOldNid(rawText)
  }

  // Smart NID format: normalize control characters (<RS>, <GS>, <EOT> or ASCII 0x1E, 0x1D, 0x04)
  const cleaned = rawText
    .replace(/^<\][^?]?\??(<RS>|\x1e)?/, '')
    .replace(/(<EOT>|\x04)$/, '')

  const parts = cleaned.split(/<GS>|\x1d|<RS>|\x1e/).filter(Boolean)
  const fields: NidField[] = []
  const summary: ParsedNid['summary'] = {}

  for (const part of parts) {
    const key = part.slice(0, 2)
    const rawValue = part.slice(2)
    const meta = FIELD_META[key]

    const formattedValue = meta?.format ? meta.format(rawValue) : rawValue

    if (key === 'NM') summary.name = formattedValue
    if (key === 'NW') summary.smartNid = formattedValue
    if (key === 'OL') summary.oldNid = formattedValue
    if (key === 'BR') summary.dob = formattedValue
    if (key === 'DT') summary.issueDate = formattedValue

    fields.push({
      key,
      rawValue,
      formattedValue,
      label: meta?.label ?? { en: `Field ${key}`, bn: `তথ্য (${key})` },
      description: meta?.description ?? {
        en: 'Additional encoded field from the NID barcode.',
        bn: 'এনআইডি বারকোড থেকে প্রাপ্ত অতিরিক্ত তথ্য।',
      },
      category: meta?.category ?? 'admin',
    })
  }

  return { cardType: 'smart', raw: rawText, fields, summary }
}

function parseOldNid(rawText: string): ParsedNid {
  const fields: NidField[] = []
  const summary: ParsedNid['summary'] = {}

  const extractTag = (tag: string): string | null => {
    const match = rawText.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i'))
    return match ? match[1] : null
  }

  const name = extractTag('name')
  if (name !== null) {
    summary.name = name.trim()
    fields.push({
      key: 'NM',
      rawValue: name,
      formattedValue: name.trim(),
      label: FIELD_META.NM.label,
      description: FIELD_META.NM.description,
      category: 'identity',
    })
  }

  const pin = extractTag('pin')
  if (pin !== null) {
    summary.oldNid = pin.trim()
    fields.push({
      key: 'PIN',
      rawValue: pin,
      formattedValue: pin.trim(),
      label: { en: 'Old NID Number (PIN)', bn: 'পুরাতন এনআইডি নম্বর (PIN)' },
      description: {
        en: '13-digit or 17-digit Personal Identification Number from the old laminated NID.',
        bn: 'পুরাতন লেমিনেটেড এনআইডি কার্ডের ১৩ বা ১৭ সংখ্যার পিন নম্বর।',
      },
      category: 'identity',
    })
  }

  const dob = extractTag('DOB')
  if (dob !== null) {
    summary.dob = dob.trim()
    fields.push({
      key: 'BR',
      rawValue: dob,
      formattedValue: dob.trim(),
      label: FIELD_META.BR.label,
      description: FIELD_META.BR.description,
      category: 'identity',
    })
  }

  const fp = extractTag('FP')
  let fmrData: FmrData | undefined
  if (fp !== null) {
    fmrData = parseFmrMinutiae(fp)
  }

  const ds = extractTag('ds')
  if (ds !== null) {
    fields.push({
      key: 'DS',
      rawValue: `[Binary DS ${ds.length} chars]`,
      formattedValue: `Digital Signature (${ds.length} bytes)`,
      label: FIELD_META.SG.label,
      description: FIELD_META.SG.description,
      category: 'security',
    })
  }

  return { cardType: 'old', raw: rawText, fields, fmrData, summary }
}

function parseFmrMinutiae(fpRaw: string): FmrData | undefined {
  const bytes = new Uint8Array(fpRaw.length)
  for (let i = 0; i < fpRaw.length; i++) {
    bytes[i] = fpRaw.charCodeAt(i) & 0xff
  }
  if (bytes.length < 28) return undefined
  // Check "FMR" magic header
  if (bytes[0] !== 0x46 || bytes[1] !== 0x4d || bytes[2] !== 0x52) return undefined

  const width = (bytes[14] << 8) | bytes[15] || 400
  const height = (bytes[16] << 8) | bytes[17] || 500
  const count = bytes[27]
  const minutiae: FmrMinutia[] = []

  let offset = 28
  for (let i = 0; i < count && offset + 6 <= bytes.length; i++, offset += 6) {
    const typeBits = (bytes[offset] >> 6) & 0x03
    const x = ((bytes[offset] & 0x3f) << 8) | bytes[offset + 1]
    const y = ((bytes[offset + 2] & 0x3f) << 8) | bytes[offset + 3]
    const angleDeg = (bytes[offset + 4] / 256) * 360
    const quality = bytes[offset + 5]
    minutiae.push({
      x,
      y,
      angleDeg,
      type: typeBits === 1 ? 'ending' : typeBits === 2 ? 'bifurcation' : 'other',
      quality,
    })
  }

  return { width, height, minutiae }
}
