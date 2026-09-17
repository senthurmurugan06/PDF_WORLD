// ============================================================
// Protect PDF - Export Engine (Pluggable Abstraction)
// ============================================================
//
// Interface: ProtectExportEngine
// Implementation: ClientProtectExportEngine (pdf-lib + @pdfsmaller/pdf-encrypt)
//
// Handles protected PDF export with encryption and permissions.
// Uses pdf-lib for PDF creation and @pdfsmaller/pdf-encrypt for
// real AES-256/RC4 encryption (pdf-lib has no encryption support).
//
// Future replacement: LibreOffice, Aspose, Cloud-based, etc.
// ============================================================

import { PDFDocument } from "pdf-lib"
import { encryptPDF } from "@pdfsmaller/pdf-encrypt"
import type { EncryptionAlgorithm } from "@/types/protectPdf"

export interface ProtectExportOptions {
  readonly userPassword: string
  readonly ownerPassword: string
  readonly algorithm: EncryptionAlgorithm
  readonly sourcePassword: string | null
  readonly permissions: {
    readonly printing: boolean
    readonly highQualityPrinting: boolean
    readonly editing: boolean
    readonly copying: boolean
    readonly extracting: boolean
    readonly annotations: boolean
    readonly formFilling: boolean
    readonly accessibility: boolean
    readonly documentAssembly: boolean
  }
  readonly preserveMetadata: boolean
  readonly preserveBookmarks: boolean
}

export interface ProtectExportEngine {
  /** Protect a PDF with encryption and permissions */
  protectPdf(file: File, options: ProtectExportOptions): Promise<Blob>

  /** Release resources */
  dispose(): void
}

export class ClientProtectExportEngine implements ProtectExportEngine {
  async protectPdf(file: File, options: ProtectExportOptions): Promise<Blob> {
    const arrayBuffer = await file.arrayBuffer()

    const srcDoc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const newDoc = await PDFDocument.create()

    const pageIndices = srcDoc.getPageIndices()
    const copiedPages = await newDoc.copyPages(srcDoc, pageIndices)

    for (const page of copiedPages) {
      newDoc.addPage(page)
    }

    if (options.preserveMetadata) {
      const title = srcDoc.getTitle()
      const author = srcDoc.getAuthor()
      const subject = srcDoc.getSubject()
      const keywords = srcDoc.getKeywords()
      const creator = srcDoc.getCreator()
      const producer = srcDoc.getProducer()
      const creationDate = srcDoc.getCreationDate()
      const modDate = srcDoc.getModificationDate()

      if (title) newDoc.setTitle(title)
      if (author) newDoc.setAuthor(author)
      if (subject) newDoc.setSubject(subject)
      if (keywords && keywords.length > 0) {
        newDoc.setKeywords([...keywords])
      }
      if (creator) newDoc.setCreator(creator)
      if (producer) newDoc.setProducer(producer)
      if (creationDate) newDoc.setCreationDate(creationDate)
      if (modDate) newDoc.setModificationDate(modDate)
    }

    const plainPdfBytes = await newDoc.save()

    const userPassword = options.userPassword || options.ownerPassword
    const ownerPassword = options.ownerPassword || options.userPassword

    const encryptedBytes = await encryptPDF(
      new Uint8Array(plainPdfBytes),
      userPassword,
      {
        ownerPassword,
        algorithm: options.algorithm === "aes-256" ? "AES-256" : "RC4",
        allowPrinting: options.permissions.printing,
        allowHighQualityPrint: options.permissions.highQualityPrinting,
        allowModifying: options.permissions.editing,
        allowCopying: options.permissions.copying,
        allowAnnotating: options.permissions.annotations,
        allowFillingForms: options.permissions.formFilling,
        allowExtraction: options.permissions.accessibility,
        allowAssembly: options.permissions.documentAssembly,
      },
    )

    return new Blob([new Uint8Array(encryptedBytes)], { type: "application/pdf" })
  }

  dispose(): void {
    // No persistent resources to clean up
  }
}

export function createProtectExportEngine(): ProtectExportEngine {
  return new ClientProtectExportEngine()
}
