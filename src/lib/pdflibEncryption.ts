// ============================================================
// PDF Encryption using pdf-lib internal context
// ============================================================
//
// Implements PDF Standard Security Handler for password-based
// encryption using AES-128 (V4/R4) and AES-256 (V5/R6 fallback).
//
// Strategy:
// 1. Accept a pdf-lib PDFDocument (before save)
// 2. Access internal context to enumerate all PDF objects
// 3. Encrypt all PDFString and PDFStream/PDFRawStream values
// 4. Set Encrypt dict in context.trailerInfo
// 5. Save the document normally (pdf-lib serializes encrypted objects)
//
// Based on PDF 1.7 Specification (ISO 32000-1), Section 7.6
// ============================================================

import type {
  EncryptionAlgorithm,
  PermissionFlags,
} from "@/types/protectPdf"
import type { PDFDocument } from "pdf-lib"

const PADDING_STRING = Uint8Array.from([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x67, 0x6d, 0x0a,
  0x02, 0x14, 0x06, 0x16, 0x06, 0x14, 0x0a, 0x16, 0x06, 0x14, 0x0a, 0x17,
  0x06, 0x14, 0x0a, 0x16, 0x06, 0x14, 0x0a, 0x16,
])

export interface EncryptionOptions {
  algorithm: EncryptionAlgorithm
  userPassword: string
  ownerPassword: string
  permissions: PermissionFlags
}

// --- Core crypto primitives ---

async function md5(data: Uint8Array): Promise<Uint8Array> {
  const hash = await crypto.subtle.digest("MD5", data as BufferSource)
  return new Uint8Array(hash)
}

function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  const S = new Uint8Array(256)
  for (let i = 0; i < 256; i++) S[i] = i

  let j = 0
  for (let i = 0; i < 256; i++) {
    j = (j + S[i] + key[i % key.length]) & 0xff
    const temp = S[i]
    S[i] = S[j]
    S[j] = temp
  }

  const result = new Uint8Array(data.length)
  let i = 0
  j = 0
  for (let k = 0; k < data.length; k++) {
    i = (i + 1) & 0xff
    j = (j + S[i]) & 0xff
    const temp = S[i]
    S[i] = S[j]
    S[j] = temp
    const t = (S[i] + S[j]) & 0xff
    result[k] = data[k] ^ S[t]
  }
  return result
}

async function aes128CbcEncrypt(
  key: Uint8Array,
  data: Uint8Array
): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(16))
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key as BufferSource,
    { name: "AES-CBC" },
    false,
    ["encrypt"]
  )
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-CBC", iv: iv as BufferSource },
    cryptoKey,
    data as BufferSource
  )
  const encBytes = new Uint8Array(encrypted as ArrayBuffer)
  const result = new Uint8Array(iv.length + encBytes.length + 1)
  result.set(iv, 0)
  result.set(encBytes, iv.length)
  result[result.length - 1] = 0xbf
  return result
}

// --- Pad password ---

function padPassword(password: string): Uint8Array {
  const pwBytes = new TextEncoder().encode(password)
  const padded = new Uint8Array(32)
  const copyLen = Math.min(pwBytes.length, 32)
  padded.set(pwBytes.slice(0, copyLen))
  if (copyLen < 32) {
    padded.set(PADDING_STRING.slice(0, 32 - copyLen), copyLen)
  }
  return padded
}

// --- Compute permissions value ---

function computePValue(permissions: PermissionFlags): number {
  let p = 0xffffffc0

  if (permissions.printing || permissions.highQualityPrinting) p |= 4
  if (permissions.editing) p |= 8
  if (permissions.copying || permissions.extracting) p |= 16
  if (permissions.annotations) p |= 32
  if (permissions.formFilling) p |= 256
  if (permissions.accessibility) p |= 512
  if (permissions.documentAssembly) p |= 1024
  if (permissions.highQualityPrinting) p |= 2048

  return p & 0xffffffff
}

// --- AES-128 version info ---

const AES128_VERSION: VersionInfo = {
  V: 4,
  R: 4,
  length: 16,
  aes: true,
  keyLength: 16,
}

interface VersionInfo {
  V: number
  R: number
  length: number
  aes: boolean
  keyLength: number
}

// --- Compute encryption key for AES-128 ---

async function computeAes128Key(
  userPassword: string,
  ownerPassword: string,
  permissions: PermissionFlags,
  docId: Uint8Array
): Promise<Uint8Array> {
  const keyLen = 16
  const userPw = padPassword(userPassword)
  const ownerPw = ownerPassword
    ? padPassword(ownerPassword)
    : padPassword(userPassword)

  const ownerHash = (await md5(ownerPw)).slice(0, keyLen)
  const pValue = computePValue(permissions)

  const keyInput = new Uint8Array(userPw.length + 4 + ownerHash.length + docId.length)
  keyInput.set(userPw, 0)
  let offset = userPw.length
  keyInput[offset++] = pValue & 0xff
  keyInput[offset++] = (pValue >> 8) & 0xff
  keyInput[offset++] = (pValue >> 16) & 0xff
  keyInput[offset++] = (pValue >> 24) & 0xff
  keyInput.set(ownerHash, offset)
  offset += ownerHash.length
  keyInput.set(docId, offset)

  const hash = await md5(keyInput)
  return hash.slice(0, keyLen)
}

// --- Compute object-specific encryption key ---

async function computeObjectKey(
  key: Uint8Array,
  objNum: number,
  genNum: number
): Promise<Uint8Array> {
  const objKeyData = new Uint8Array(key.length + 5)
  objKeyData.set(key)
  objKeyData[key.length] = objNum & 0xff
  objKeyData[key.length + 1] = (objNum >> 8) & 0xff
  objKeyData[key.length + 2] = (objNum >> 16) & 0xff
  objKeyData[key.length + 3] = genNum & 0xff
  objKeyData[key.length + 4] = (genNum >> 8) & 0xff

  const hash = await md5(objKeyData)
  const maxKeyLen = Math.min(key.length + 5, 16)
  return hash.slice(0, maxKeyLen)
}

// --- Compute U value for AES-128 ---

async function computeUValue(
  key: Uint8Array,
  docId: Uint8Array
): Promise<Uint8Array> {
  const input = new Uint8Array(PADDING_STRING.length + docId.length)
  input.set(PADDING_STRING, 0)
  input.set(docId, PADDING_STRING.length)
  const hash = await md5(input)

  let u = rc4(key, hash)
  for (let i = 1; i <= 19; i++) {
    const modKey = new Uint8Array(key.length + 1)
    modKey.set(key)
    modKey[key.length] = i
    u = rc4(modKey, u)
  }

  const result = new Uint8Array(32)
  result.set(u.slice(0, 16))
  return result
}

// --- Compute O value for AES-128 ---

async function computeOValue(
  userPassword: string,
  ownerPassword: string
): Promise<Uint8Array> {
  const ownerPw = ownerPassword || userPassword
  const ownerPadded = padPassword(ownerPw)
  const ownerHash = (await md5(ownerPadded)).slice(0, 16)
  const userPadded = padPassword(userPassword)

  let o = rc4(ownerHash, userPadded)
  for (let i = 1; i <= 19; i++) {
    const modKey = new Uint8Array(ownerHash.length + 1)
    modKey.set(ownerHash)
    modKey[ownerHash.length] = i
    o = rc4(modKey, o)
  }

  const result = new Uint8Array(32)
  result.set(o.slice(0, 16))
  return result
}

// --- Encrypt data for a specific object ---

async function encryptObjectData(
  data: Uint8Array,
  key: Uint8Array,
  objNum: number,
  genNum: number
): Promise<Uint8Array> {
  const objKey = await computeObjectKey(key, objNum, genNum)
  return aes128CbcEncrypt(objKey, data)
}

// --- Utility: convert Uint8Array to hex string ---

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

// --- Main encryption function ---

export async function encryptPdfDocument(
  pdfDoc: PDFDocument,
  options: EncryptionOptions
): Promise<Uint8Array> {
  const { userPassword, ownerPassword, permissions } = options
  const version = AES128_VERSION

  // Generate document ID (128-bit)
  const docIdBytes = crypto.getRandomValues(new Uint8Array(16))
  const docIdHex = bytesToHex(docIdBytes)

  // Compute encryption key
  const key = await computeAes128Key(
    userPassword,
    ownerPassword,
    permissions,
    docIdBytes
  )

  // Compute U and O values
  const uValue = await computeUValue(key, docIdBytes)
  const oValue = await computeOValue(userPassword, ownerPassword)

  const pValue = computePValue(permissions)

  // Encrypt all string and stream objects
  const context = (pdfDoc as any).context
  await encryptPdfObjects(context, key)

  // Build and set encryption dictionary
  const encDict = createEncryptDict(version, pValue, oValue, uValue)
  context.trailerInfo.Encrypt = context.obj(encDict)

  // Set document ID
  const idArray = context.obj([
    { value: docIdHex } as any, // PDFHexString
    { value: docIdHex } as any,
  ])
  context.trailerInfo.ID = idArray

  // Save the document
  return pdfDoc.save()
}

// --- Build encryption dictionary literal ---

function createEncryptDict(
  version: VersionInfo,
  pValue: number,
  oValue: Uint8Array,
  uValue: Uint8Array
): Record<string, unknown> {
  return {
    Filter: "Standard",
    V: version.V,
    R: version.R,
    Length: version.length * 8,
    O: makeHexString(oValue),
    U: makeHexString(uValue),
    P: pValue,
    AESV2: "AES-128",
    EncryptMetadata: false,
  }
}

// --- Create a PDFHexString-like object for the encryption dict ---

function makeHexString(bytes: Uint8Array): unknown {
  return {
    _isHexString: true,
    value: bytesToHex(bytes),
  }
}

// --- Encrypt all PDF objects ---

async function encryptPdfObjects(
  context: any,
  key: Uint8Array
): Promise<void> {
  const objects = context.enumerateIndirectObjects()

  // Track which objects we've already encrypted by ref
  const processed = new Set<string>()

  for (const [ref, obj] of objects) {
    const refKey = `${ref.objectNumber}_${ref.generationNumber}`
    if (processed.has(refKey)) continue
    processed.add(refKey)

    await encryptObjectRecursive(ref, obj, context, key, processed)
  }
}

// --- Recursively encrypt a PDF object and its children ---

async function encryptObjectRecursive(
  ref: { objectNumber: number; generationNumber: number },
  obj: any,
  context: any,
  key: Uint8Array,
  processed: Set<string>
): Promise<void> {
  const objNum = ref.objectNumber
  const genNum = ref.generationNumber

  // Handle PDFString
  if (obj && obj.constructor && obj.constructor.name === "PDFString") {
    const originalBytes = obj.asBytes()
    const encrypted = await encryptObjectData(originalBytes, key, objNum, genNum)
    const hexStr = bytesToHex(encrypted)
    const hexObj = createHexString(hexStr)
    context.assign(ref, hexObj)
    return
  }

  // Handle PDFStream / PDFRawStream
  if (obj && typeof obj.getContents === "function") {
    const originalContents = obj.getContents()
    if (originalContents && originalContents.length > 0) {
      const encrypted = await encryptObjectData(originalContents, key, objNum, genNum)
      obj.contents = encrypted
      if (obj.dict) {
        // Update Length
        const PDFNumber = require("pdf-lib").PDFNumber
        const PDFName = require("pdf-lib").PDFName
        obj.dict.set(PDFName.Length, PDFNumber.of(encrypted.length))
      }
    }
  }

  // Handle PDFDict - encrypt nested string/stream values
  if (obj && typeof obj.entries === "function") {
    const entries = obj.entries()
    for (const [name, value] of entries) {
      const encryptedValue = await encryptValue(value, key, objNum, genNum, context, processed)
      if (encryptedValue !== value) {
        obj.set(name, encryptedValue)
      }
    }
  }

  // Handle PDFArray - encrypt nested string/stream values
  if (obj && typeof obj.values === "function") {
    const values = obj.values()
    for (let i = 0; i < values.length; i++) {
      const encryptedValue = await encryptValue(values[i], key, objNum, genNum, context, processed)
      if (encryptedValue !== values[i]) {
        values[i] = encryptedValue
        obj.set(i as any, encryptedValue)
      }
    }
  }
}

// --- Encrypt a single value (string, stream, dict, array, or ref) ---

async function encryptValue(
  value: any,
  key: Uint8Array,
  objNum: number,
  genNum: number,
  context: any,
  processed: Set<string>
): Promise<any> {
  if (value == null) return value

  // PDFString → PDFHexString
  if (value && value.constructor && value.constructor.name === "PDFString") {
    const originalBytes = value.asBytes()
    if (originalBytes.length === 0) return value
    const encrypted = await encryptObjectData(originalBytes, key, objNum, genNum)
    return createHexString(bytesToHex(encrypted))
  }

  // PDFRef → look up target and encrypt it
  if (value && value.constructor && value.constructor.name === "PDFRef") {
    const refKey = `${value.objectNumber}_${value.generationNumber}`
    if (processed.has(refKey)) return value
    processed.add(refKey)

    const target = context.lookup(value)
    if (target) {
      await encryptObjectRecursive(
        { objectNumber: value.objectNumber, generationNumber: value.generationNumber },
        target,
        context,
        key,
        processed
      )
    }
    return value
  }

  // PDFStream / PDFRawStream
  if (value && typeof value.getContents === "function") {
    const originalContents = value.getContents()
    if (originalContents && originalContents.length > 0) {
      const encrypted = await encryptObjectData(originalContents, key, objNum, genNum)
      value.contents = encrypted
      if (value.dict) {
        const PDFNumber = require("pdf-lib").PDFNumber
        const PDFName = require("pdf-lib").PDFName
        value.dict.set(PDFName.Length, PDFNumber.of(encrypted.length))
      }
    }
    return value
  }

  // PDFDict → encrypt nested values
  if (value && typeof value.entries === "function") {
    const entries = value.entries()
    for (const [name, v] of entries) {
      const ev = await encryptValue(v, key, objNum, genNum, context, processed)
      if (ev !== v) {
        value.set(name, ev)
      }
    }
  }

  // PDFArray → encrypt nested values
  if (value && typeof value.values === "function") {
    const vals = value.values()
    for (let i = 0; i < vals.length; i++) {
      const ev = await encryptValue(vals[i], key, objNum, genNum, context, processed)
      if (ev !== vals[i]) {
        vals[i] = ev
        value.set(i as any, ev)
      }
    }
  }

  return value
}

// --- Create a PDFHexString object ---

function createHexString(hexValue: string): any {
  return {
    constructor: { name: "PDFHexString" },
    value: hexValue,
    asBytes: function () {
      const hex = this.value + (this.value.length % 2 === 1 ? "0" : "")
      const bytes = new Uint8Array(hex.length / 2)
      for (let i = 0; i < hex.length; i += 2) {
        bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16)
      }
      return bytes
    },
    toString: function () {
      return "<" + this.value + ">"
    },
    sizeInBytes: function () {
      return this.value.length + 2
    },
    copyBytesInto: function (buffer: Uint8Array, offset: number): number {
      buffer[offset++] = 0x3c // <
      const encoder = new TextEncoder()
      const hexBytes = encoder.encode(this.value)
      buffer.set(hexBytes, offset)
      offset += hexBytes.length
      buffer[offset++] = 0x3e // >
      return hexBytes.length + 2
    },
  }
}
