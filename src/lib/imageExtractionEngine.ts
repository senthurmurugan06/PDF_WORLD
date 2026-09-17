// ============================================================
// Image Extraction Engine - Extract Images from PDF
// ============================================================

import * as pdfjsLib from "pdfjs-dist";
import type { ExtractedImage, PdfMarkdownProgress } from "@/types/pdfMarkdown";

interface IImageExtractionEngine {
  extractImages(
    file: File,
    onProgress?: (p: PdfMarkdownProgress) => void
  ): Promise<ExtractedImage[]>;
}

export function createImageExtractionEngine(): IImageExtractionEngine {
  let abortController: AbortController | null = null;

  const extractImages = async (
    file: File,
    onProgress?: (p: PdfMarkdownProgress) => void
  ): Promise<ExtractedImage[]> => {
    abortController = new AbortController();
    const signal = abortController.signal;

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const images: ExtractedImage[] = [];
      let imageCounter = 0;

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        if (signal.aborted) throw new Error("Image extraction cancelled");

        onProgress?.({
          phase: "images",
          current: pageNum,
          total: pdf.numPages,
          message: `Extracting images from page ${pageNum} of ${pdf.numPages}`,
        });

        try {
          const page = await pdf.getPage(pageNum);
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;

          const viewport = page.getViewport({ scale: 1.5 });
          canvas.width = viewport.width;
          canvas.height = viewport.height;

          await page.render({
            canvasContext: ctx as unknown as CanvasRenderingContext2D,
            viewport,
            canvas,
          }).promise;

          // Check for image objects via operator list
          const opList = await page.getOperatorList();
          for (let i = 0; i < opList.fnArray.length; i++) {
            if (opList.fnArray[i] === pdfjsLib.OPS.paintImageXObject) {
              const imgName = opList.argsArray[i] as string;
              try {
                const imgData = await new Promise<unknown>((resolve) => {
                  (
                    page as unknown as {
                      commonObjs: {
                        get: (
                          name: string,
                          cb: (obj: unknown) => void
                        ) => void;
                      };
                    }
                  ).commonObjs.get(imgName, resolve);
                });

                if (imgData && typeof imgData === "object" && "width" in imgData && "height" in imgData) {
                  const imgObj = imgData as {
                    width: number;
                    height: number;
                    data?: Uint8ClampedArray;
                  };
                  const imgCanvas = document.createElement("canvas");
                  imgCanvas.width = imgObj.width;
                  imgCanvas.height = imgObj.height;
                  const imgCtx = imgCanvas.getContext("2d");
                  if (!imgCtx) continue;

                  if (imgObj.data) {
                    const imgDataObj = imgCtx.createImageData(
                      imgObj.width,
                      imgObj.height
                    );
                    imgDataObj.data.set(imgObj.data);
                    imgCtx.putImageData(imgDataObj, 0, 0);
                  }

                  imageCounter++;
                  const dataUrl = imgCanvas.toDataURL("image/png");
                  const base64 = dataUrl.split(",")[1];

                  images.push({
                    id: `img-${pageNum}-${imageCounter}`,
                    pageIndex: pageNum - 1,
                    x: 0,
                    y: 0,
                    width: imgObj.width,
                    height: imgObj.height,
                    dataUrl,
                    base64,
                    format: "png",
                    size: base64.length,
                    filename: `page${pageNum}-image${imageCounter}.png`,
                  });
                }
              } catch {
                // Image object may not be available
              }
            }
          }
        } catch {
          // Skip pages that fail image extraction
        }
      }

      return images;
    } finally {
      abortController = null;
    }
  };

  return {
    extractImages,
  };
}
