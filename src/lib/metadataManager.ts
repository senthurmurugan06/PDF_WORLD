// ============================================================
// Metadata Manager - Pluggable Abstraction
// ============================================================
//
// Interface: MetadataManager
// Implementation: PdfLibMetadataManager (client-side via pdf-lib)
//
// Future replacements: Apache PDFBox metadata, etc.
// ============================================================

import type {
  DocumentMetadata,
  PdfAStandard,
} from "@/types/pdfA"

// --- Engine Interface ---

export interface MetadataManager {
  /** Get document metadata */
  getMetadata(file: File, password?: string): Promise<DocumentMetadata>

  /** Update document metadata */
  updateMetadata(
    file: File,
    metadata: Partial<DocumentMetadata>,
    standard: PdfAStandard,
    password?: string
  ): Promise<File>

  /** Generate XMP metadata string */
  generateXmp(
    metadata: DocumentMetadata,
    standard: PdfAStandard
  ): string

  /** Release resources */
  dispose(): void
}

// --- Helper: Generate XMP metadata ---
function buildXmpMetadata(metadata: DocumentMetadata, standard: PdfAStandard): string {
  const now = new Date().toISOString()
  const creationDate = metadata.creationDate?.toISOString() || now
  const modDate = metadata.modificationDate?.toISOString() || now

  const pdfASchema = getStandardXmpSchema(standard)

  return `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:pdf="http://ns.adobe.com/pdf/1.3/"
      xmlns:xmp="http://ns.adobe.com/xap/1.0/"
      xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/"
      xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"
      ${pdfASchema}>
      <dc:title>
        <rdf:Alt>
          <rdf:li xml:lang="x-default">${escapeXml(metadata.title || "")}</rdf:li>
        </rdf:Alt>
      </dc:title>
      <dc:creator>
        <rdf:Seq>
          <rdf:li>${escapeXml(metadata.author || "")}</rdf:li>
        </rdf:Seq>
      </dc:creator>
      <dc:description>
        <rdf:Alt>
          <rdf:li xml:lang="x-default">${escapeXml(metadata.subject || "")}</rdf:li>
        </rdf:Alt>
      </dc:description>
      <dc:subject>
        <rdf:Bag>
          ${metadata.keywords.map((kw) => `<rdf:li>${escapeXml(kw)}</rdf:li>`).join("\n          ")}
        </rdf:Bag>
      </dc:subject>
      <pdf:Producer>${escapeXml(metadata.producer || "PDFWorld")}</pdf:Producer>
      <pdf:Creator>${escapeXml(metadata.creator || "PDFWorld")}</pdf:Creator>
      <xmp:CreateDate>${creationDate}</xmp:CreateDate>
      <xmp:ModifyDate>${modDate}</xmp:ModifyDate>
      <xmp:CreatorTool>${escapeXml(metadata.creator || "PDFWorld")}</xmp:CreatorTool>
      <pdfaid:part>${getStandardPart(standard)}</pdfaid:part>
      <pdfaid:conformance>${getStandardConformance(standard)}</pdfaid:conformance>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`
}

function getStandardXmpSchema(_standard: PdfAStandard): string {
  return `xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"`
}

function getStandardPart(standard: PdfAStandard): string {
  switch (standard) {
    case "pdfa-1b":
      return "1"
    case "pdfa-2b":
    case "pdfa-2u":
      return "2"
    case "pdfa-3b":
    case "pdfa-3u":
      return "3"
    case "pdfa-4":
      return "4"
    default:
      return "2"
  }
}

function getStandardConformance(standard: PdfAStandard): string {
  if (standard.includes("-u")) return "U"
  if (standard === "pdfa-4") return ""
  return "B"
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

// --- Client Implementation ---

export class PdfLibMetadataManager implements MetadataManager {
  async getMetadata(file: File, _password?: string): Promise<DocumentMetadata> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const doc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    const title = doc.getTitle() || null
    const author = doc.getAuthor() || null
    const subject = doc.getSubject() || null
    const keywords = doc.getKeywords() || []
    const creator = doc.getCreator() || null
    const producer = doc.getProducer() || null

    return {
      title,
      author,
      subject,
      keywords: Array.isArray(keywords) ? keywords : [keywords],
      creator,
      producer,
      language: null,
      creationDate: null,
      modificationDate: null,
      xmpMetadata: {},
    }
  }

  async updateMetadata(
    file: File,
    metadata: Partial<DocumentMetadata>,
    _standard: PdfAStandard,
    _password?: string
  ): Promise<File> {
    const { PDFDocument } = await import("pdf-lib")
    const arrayBuffer = await file.arrayBuffer()
    const doc = await PDFDocument.load(arrayBuffer, {
      ignoreEncryption: true,
    })

    // Update metadata
    if (metadata.title !== undefined) doc.setTitle(metadata.title ?? "")
    if (metadata.author !== undefined) doc.setAuthor(metadata.author ?? "")
    if (metadata.subject !== undefined) doc.setSubject(metadata.subject ?? "")
    if (metadata.keywords !== undefined) doc.setKeywords([...metadata.keywords])
    if (metadata.creator !== undefined) doc.setCreator(metadata.creator ?? "")
    if (metadata.producer !== undefined) doc.setProducer(metadata.producer ?? "")

    // Save with metadata
    const pdfBytes = await doc.save({
      useObjectStreams: false,
      addDefaultPage: false,
    })

    const pdfArray = pdfBytes instanceof Uint8Array ? pdfBytes : new Uint8Array(pdfBytes as any)
    const blob = new Blob([pdfArray], { type: "application/pdf" })
    return new File([blob], file.name, { type: "application/pdf" })
  }

  generateXmp(metadata: DocumentMetadata, standard: PdfAStandard): string {
    return buildXmpMetadata(metadata, standard)
  }

  dispose(): void {
    // Nothing to clean up
  }
}

// --- Engine Factory ---

export function createMetadataManager(): MetadataManager {
  return new PdfLibMetadataManager()
}
