import { PDFDocument } from "pdf-lib"
import { encryptPdfDocument } from "@/lib/pdflibEncryption"

async function test() {
  const pdfDoc = await PDFDocument.create()
  const page = pdfDoc.addPage([600, 400])
  page.drawText("Hello, encrypted PDF!", { x: 100, y: 200, size: 20 })
  page.drawText("This is line 2", { x: 100, y: 170, size: 14 })

  pdfDoc.setTitle("Test PDF")
  pdfDoc.setAuthor("Test Author")
  pdfDoc.setSubject("Test Subject")

  const encrypted = await encryptPdfDocument(pdfDoc, {
    algorithm: "aes-128",
    userPassword: "secret",
    ownerPassword: "ownerpass",
    permissions: {
      printing: true,
      highQualityPrinting: true,
      editing: false,
      copying: false,
      extracting: false,
      annotations: true,
      formFilling: true,
      accessibility: true,
      documentAssembly: true,
    },
  })

  console.log("Encrypted PDF size:", encrypted.length, "bytes")
}

test().catch(console.error)
