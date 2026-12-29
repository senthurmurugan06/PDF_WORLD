// ============================================================
// PDF Decryption — Standard Security Handler (ISO 32000)
// ============================================================
//
// Genuinely decrypts a password-protected PDF in the browser:
// derives the file encryption key from the user or owner
// password, decrypts every string and stream in place via
// pdf-lib's object model, drops the /Encrypt dictionary and
// re-saves. Supports:
//   - V5 R5/R6  AES-256 (AESV3 crypt filter)
//   - V4        AES-128 (AESV2) and RC4 (V2 crypt filter)
//   - V1/V2     RC4-40 / RC4-128 (R2–R4)
// Crypto primitives (MD5, RC4, Algorithm 2.B hash, password
// encoding) come from @pdfsmaller/pdf-encrypt, already a
// dependency for Protect PDF; AES-CBC uses WebCrypto.
//
// A wrong password throws IncorrectPasswordError before any
// output is produced — never a silently still-encrypted file.
// ============================================================

import {
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFDict,
  PDFArray,
  PDFString,
  PDFHexString,
  PDFRawStream,
  PDFRef,
  type PDFObject,
} from "pdf-lib"
import {
  md5,
  RC4,
  computeHash2B,
  encodePasswordAES256,
  encodePasswordLegacy,
  aes256CbcEncryptNoPad,
  sha256,
} from "@pdfsmaller/pdf-encrypt"

export class IncorrectPasswordError extends Error {
  constructor() {
    super("Incorrect password")
    this.name = "IncorrectPasswordError"
  }
}

const PADDING = new Uint8Array([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56,
  0xff, 0xfa, 0x01, 0x08, 0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
])

function concat(...arrays: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(arrays.reduce((n, a) => n + a.length, 0))
  let off = 0
  for (const a of arrays) {
    out.set(a, off)
    off += a.length
  }
  return out
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
}

async function aesCbcDecrypt(
  key: Uint8Array,
  iv: Uint8Array,
  ciphertext: Uint8Array,
): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key as BufferSource,
    "AES-CBC",
    false,
    ["decrypt"],
  )
  const plain = await crypto.subtle.decrypt(
    { name: "AES-CBC", iv: iv as BufferSource },
    cryptoKey,
    ciphertext as BufferSource,
  )
  return new Uint8Array(plain)
}

/**
 * AES-256-CBC decrypt of block-aligned data with no PKCS#7 padding
 * (UE/OE entries). WebCrypto only offers padded CBC, so append a
 * crafted final block that decrypts to a full padding block; the
 * API then strips exactly that block and returns the raw plaintext.
 */
async function aes256CbcDecryptRaw(
  key: Uint8Array,
  ciphertext: Uint8Array,
): Promise<Uint8Array> {
  const last = ciphertext.slice(-16)
  const padBlock = new Uint8Array(16).fill(16)
  const xored = padBlock.map((b, i) => b ^ last[i])
  const extra = await aes256CbcEncryptNoPad(xored, key, new Uint8Array(16))
  return aesCbcDecrypt(key, new Uint8Array(16), concat(ciphertext, extra))
}

interface EncryptInfo {
  dict: PDFDict
  ref: PDFRef | null
  v: number
  r: number
  lengthBits: number
  p: number
  encryptMetadata: boolean
  o: Uint8Array
  u: Uint8Array
  oe: Uint8Array | null
  ue: Uint8Array | null
  stmFilter: string
  strFilter: string
  cryptFilters: Map<string, string> // filter name -> CFM
}

function dictBytes(dict: PDFDict, key: string): Uint8Array | null {
  const obj = dict.lookup(PDFName.of(key))
  if (obj instanceof PDFString || obj instanceof PDFHexString) {
    return obj.asBytes()
  }
  return null
}

function readEncryptInfo(doc: PDFDocument): EncryptInfo | null {
  const ctx = doc.context
  const encryptObj = ctx.trailerInfo.Encrypt
  if (!encryptObj) return null
  const dict = ctx.lookup(encryptObj, PDFDict)
  const num = (key: string, fallback: number) => {
    const o = dict.lookup(PDFName.of(key))
    return o instanceof PDFNumber ? o.asNumber() : fallback
  }
  const name = (key: string, fallback: string) => {
    const o = dict.lookup(PDFName.of(key))
    return o instanceof PDFName ? o.decodeText() : fallback
  }
  const cryptFilters = new Map<string, string>()
  const cf = dict.lookup(PDFName.of("CF"))
  if (cf instanceof PDFDict) {
    for (const [filterName, filterDict] of cf.entries()) {
      const resolved = ctx.lookup(filterDict)
      if (resolved instanceof PDFDict) {
        const cfm = resolved.lookup(PDFName.of("CFM"))
        cryptFilters.set(
          filterName.decodeText(),
          cfm instanceof PDFName ? cfm.decodeText() : "None",
        )
      }
    }
  }
  const encryptMetadataObj = dict.lookup(PDFName.of("EncryptMetadata"))
  return {
    dict,
    ref: encryptObj instanceof PDFRef ? encryptObj : null,
    v: num("V", 0),
    r: num("R", 0),
    lengthBits: num("Length", 40),
    p: num("P", 0),
    encryptMetadata:
      encryptMetadataObj === undefined ||
      encryptMetadataObj.toString() !== "false",
    o: dictBytes(dict, "O") ?? new Uint8Array(0),
    u: dictBytes(dict, "U") ?? new Uint8Array(0),
    oe: dictBytes(dict, "OE"),
    ue: dictBytes(dict, "UE"),
    // V1/V2 predate crypt filters: absence means RC4 on everything,
    // not Identity (the V4 default).
    stmFilter: name("StmF", num("V", 0) <= 2 ? "" : "Identity"),
    strFilter: name("StrF", num("V", 0) <= 2 ? "" : "Identity"),
    cryptFilters,
  }
}

function documentId(doc: PDFDocument): Uint8Array {
  const idObj = doc.context.trailerInfo.ID
  const id = idObj ? doc.context.lookup(idObj) : undefined
  if (id instanceof PDFArray && id.size() > 0) {
    const first = doc.context.lookup(id.get(0))
    if (first instanceof PDFString || first instanceof PDFHexString) {
      return first.asBytes()
    }
  }
  return new Uint8Array(0)
}

// ---- V5 (R5/R6) key derivation, ISO 32000-2 Algorithms 2.A/2.B ----

async function deriveKeyV5(
  info: EncryptInfo,
  password: string,
): Promise<Uint8Array> {
  const pw = encodePasswordAES256(password)
  const hashFor = async (salt: Uint8Array, userKey: Uint8Array) =>
    info.r >= 6
      ? computeHash2B(pw, salt, userKey)
      : sha256(concat(pw, salt, userKey))

  // Try user password: U = hash(32) || validation salt(8) || key salt(8)
  if (info.u.length >= 48 && info.ue) {
    const hash = await hashFor(info.u.slice(32, 40), new Uint8Array(0))
    if (bytesEqual(hash, info.u.slice(0, 32))) {
      const keyHash = await hashFor(info.u.slice(40, 48), new Uint8Array(0))
      return aes256CbcDecryptRaw(keyHash, info.ue)
    }
  }
  // Try owner password: same layout in O/OE, hash input includes U.
  if (info.o.length >= 48 && info.oe) {
    const hash = await hashFor(info.o.slice(32, 40), info.u.slice(0, 48))
    if (bytesEqual(hash, info.o.slice(0, 32))) {
      const keyHash = await hashFor(info.o.slice(40, 48), info.u.slice(0, 48))
      return aes256CbcDecryptRaw(keyHash, info.oe)
    }
  }
  throw new IncorrectPasswordError()
}

// ---- V1–V4 (R2–R4) key derivation, ISO 32000 Algorithms 2–7 ----

function padPassword(pwBytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(32)
  out.set(pwBytes.slice(0, 32))
  if (pwBytes.length < 32) out.set(PADDING.slice(0, 32 - pwBytes.length), pwBytes.length)
  return out
}

function computeFileKeyLegacy(
  info: EncryptInfo,
  paddedPassword: Uint8Array,
  id: Uint8Array,
  keyLength: number,
): Uint8Array {
  const pBytes = new Uint8Array(4)
  new DataView(pBytes.buffer).setInt32(0, info.p, true)
  const parts = [paddedPassword, info.o, pBytes, id]
  if (info.r >= 4 && !info.encryptMetadata) {
    parts.push(new Uint8Array([0xff, 0xff, 0xff, 0xff]))
  }
  let digest = md5(concat(...parts))
  if (info.r >= 3) {
    for (let i = 0; i < 50; i++) digest = md5(digest.slice(0, keyLength))
  }
  return digest.slice(0, keyLength)
}

function userPasswordMatches(
  info: EncryptInfo,
  fileKey: Uint8Array,
  id: Uint8Array,
): boolean {
  if (info.r === 2) {
    return bytesEqual(new RC4(fileKey).process(PADDING), info.u)
  }
  let value = md5(concat(PADDING, id))
  value = new RC4(fileKey).process(value)
  for (let i = 1; i <= 19; i++) {
    value = new RC4(fileKey.map((b) => b ^ i)).process(value)
  }
  return bytesEqual(value, info.u.slice(0, 16))
}

function deriveKeyLegacy(
  info: EncryptInfo,
  password: string,
  id: Uint8Array,
): Uint8Array {
  const keyLength = info.v >= 2 ? Math.floor(info.lengthBits / 8) : 5
  const pwBytes = encodePasswordLegacy(password)

  // As user password
  let fileKey = computeFileKeyLegacy(info, padPassword(pwBytes), id, keyLength)
  if (userPasswordMatches(info, fileKey, id)) return fileKey

  // As owner password: decrypt O to recover the (padded) user password
  let ownerKey: Uint8Array
  if (info.r === 2) {
    ownerKey = md5(padPassword(pwBytes)).slice(0, 5)
    const userPadded = new RC4(ownerKey).process(info.o)
    fileKey = computeFileKeyLegacy(info, userPadded, id, keyLength)
  } else {
    let digest = md5(padPassword(pwBytes))
    for (let i = 0; i < 50; i++) digest = md5(digest)
    ownerKey = digest.slice(0, keyLength)
    let userPadded = info.o
    for (let i = 19; i >= 0; i--) {
      userPadded = new RC4(ownerKey.map((b) => b ^ i)).process(userPadded)
    }
    fileKey = computeFileKeyLegacy(info, userPadded, id, keyLength)
  }
  if (userPasswordMatches(info, fileKey, id)) return fileKey
  throw new IncorrectPasswordError()
}

// ---- Per-object decryption ----

type CryptMethod = "None" | "V2" | "AESV2" | "AESV3"

function cryptMethod(info: EncryptInfo, filterName: string): CryptMethod {
  if (filterName === "Identity") return "None"
  const cfm = info.cryptFilters.get(filterName)
  if (cfm === "AESV3" || cfm === "AESV2" || cfm === "V2") return cfm
  if (cfm === "None") return "None"
  // V1/V2 documents have no crypt filters: everything is RC4 (V2 method)
  if (info.v <= 2) return "V2"
  throw new Error(`Unsupported PDF crypt filter method: ${cfm ?? filterName}`)
}

function objectKey(
  fileKey: Uint8Array,
  ref: PDFRef,
  aes: boolean,
): Uint8Array {
  const suffix = new Uint8Array([
    ref.objectNumber & 0xff,
    (ref.objectNumber >> 8) & 0xff,
    (ref.objectNumber >> 16) & 0xff,
    ref.generationNumber & 0xff,
    (ref.generationNumber >> 8) & 0xff,
  ])
  const material = aes
    ? concat(fileKey, suffix, new Uint8Array([0x73, 0x41, 0x6c, 0x54])) // 'sAlT'
    : concat(fileKey, suffix)
  return md5(material).slice(0, Math.min(fileKey.length + 5, 16))
}

async function decryptBytes(
  method: CryptMethod,
  fileKey: Uint8Array,
  ref: PDFRef,
  data: Uint8Array,
): Promise<Uint8Array> {
  switch (method) {
    case "None":
      return data
    case "AESV3":
      if (data.length < 32 || data.length % 16 !== 0) {
        throw new Error("Corrupt AES-256 encrypted data in PDF")
      }
      return aesCbcDecrypt(fileKey, data.slice(0, 16), data.slice(16))
    case "AESV2":
      if (data.length < 32 || data.length % 16 !== 0) {
        throw new Error("Corrupt AES-128 encrypted data in PDF")
      }
      return aesCbcDecrypt(
        objectKey(fileKey, ref, true),
        data.slice(0, 16),
        data.slice(16),
      )
    case "V2":
      return new RC4(objectKey(fileKey, ref, false)).process(data)
  }
}

interface StringJob {
  parent: PDFDict | PDFArray | null
  key: PDFName | number | PDFRef
  ref: PDFRef // containing indirect object (for per-object keys)
  value: PDFString | PDFHexString
}

/**
 * Decrypt `bytes` with `password` and return the unlocked PDF.
 * Throws IncorrectPasswordError for a wrong password; throws a
 * plain Error for unsupported/corrupt encryption. An unencrypted
 * input is returned re-saved unchanged in content.
 */
export async function decryptPdf(
  bytes: Uint8Array,
  password: string,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, {
    ignoreEncryption: true,
    updateMetadata: false,
  })
  const info = readEncryptInfo(doc)
  if (!info) {
    return doc.save({ useObjectStreams: false })
  }
  if (info.v >= 5) {
    // handled below
  } else if (info.v > 4 || info.r > 6) {
    throw new Error(`Unsupported PDF encryption (V${info.v} R${info.r})`)
  }

  const fileKey =
    info.v >= 5
      ? await deriveKeyV5(info, password)
      : deriveKeyLegacy(info, password, documentId(doc))

  const ctx = doc.context
  const stmMethod = cryptMethod(info, info.stmFilter)
  const strMethod = cryptMethod(info, info.strFilter)
  const encryptRefKey = info.ref?.toString()

  // Decrypt streams first (object streams included: pdf-lib has
  // already expanded their contents into indirect objects, and the
  // decrypted ObjStm itself is dropped on save).
  for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
    if (ref.toString() === encryptRefKey) continue
    if (!(obj instanceof PDFRawStream)) continue
    const type = obj.dict.lookup(PDFName.of("Type"))
    const typeName = type instanceof PDFName ? type.decodeText() : ""
    if (typeName === "XRef") continue // xref streams are never encrypted
    if (typeName === "Metadata" && !info.encryptMetadata) continue
    if (stmMethod === "None") continue
    const plain = await decryptBytes(stmMethod, fileKey, ref, obj.contents)
    obj.dict.set(PDFName.of("Length"), PDFNumber.of(plain.length))
    ctx.assign(ref, PDFRawStream.of(obj.dict, plain))
  }

  // Collect strings. Exempt per spec: strings in the Encrypt dict,
  // the trailer ID, and signature /Contents values.
  const jobs: StringJob[] = []
  const seen = new Set<PDFObject>()
  const walk = (obj: PDFObject, ref: PDFRef, inSignature: boolean) => {
    if (seen.has(obj)) return
    seen.add(obj)
    if (obj instanceof PDFDict) {
      const type = obj.lookup(PDFName.of("Type"))
      const isSignature =
        inSignature ||
        (type instanceof PDFName && type.decodeText() === "Sig")
      for (const [key, value] of obj.entries()) {
        const keyName = key.decodeText()
        if (isSignature && keyName === "Contents") continue
        if (value instanceof PDFString || value instanceof PDFHexString) {
          jobs.push({ parent: obj, key, ref, value })
        } else if (value instanceof PDFRef) {
          if (value.toString() === encryptRefKey) continue
          const target = ctx.lookup(value)
          if (target) walk(target, value, isSignature)
        } else {
          walk(value, ref, isSignature)
        }
      }
    } else if (obj instanceof PDFArray) {
      obj.asArray().forEach((value, index) => {
        if (value instanceof PDFString || value instanceof PDFHexString) {
          jobs.push({ parent: obj, key: index, ref, value })
        } else if (value instanceof PDFRef) {
          if (value.toString() === encryptRefKey) return
          const target = ctx.lookup(value)
          if (target) walk(target, value, inSignature)
        } else {
          walk(value, ref, inSignature)
        }
      })
    }
  }
  for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
    if (ref.toString() === encryptRefKey) continue
    if (obj instanceof PDFString || obj instanceof PDFHexString) {
      jobs.push({ parent: null, key: ref, ref, value: obj })
    } else if (obj instanceof PDFRawStream) {
      walk(obj.dict, ref, false)
    } else {
      walk(obj, ref, false)
    }
  }

  if (strMethod !== "None") {
    for (const job of jobs) {
      const plain = await decryptBytes(
        strMethod,
        fileKey,
        job.ref,
        job.value.asBytes(),
      )
      const replacement = PDFHexString.of(toHex(plain))
      if (job.parent instanceof PDFDict) {
        job.parent.set(job.key as PDFName, replacement)
      } else if (job.parent instanceof PDFArray) {
        job.parent.set(job.key as number, replacement)
      } else {
        ctx.assign(job.key as PDFRef, replacement)
      }
    }
  }

  delete ctx.trailerInfo.Encrypt
  if (info.ref) ctx.delete(info.ref)
  return doc.save({ useObjectStreams: false })
}

/** True when the PDF carries an /Encrypt dictionary. */
export async function isPdfEncrypted(bytes: Uint8Array): Promise<boolean> {
  const doc = await PDFDocument.load(bytes, {
    ignoreEncryption: true,
    updateMetadata: false,
  })
  return readEncryptInfo(doc) !== null
}
