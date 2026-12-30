export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB
export const MAX_EXTRACTED_CHARS = 120_000;
export const MAX_PDF_PAGES = 15;

export interface ParsedFileResult {
  filename: string;
  extension: string;
  text: string;
  truncated: boolean;
}

export async function parseDocumentInMemory(file: File): Promise<ParsedFileResult> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File exceeds the 8 MB limit.");
  }

  const name = file.name;
  const dot = name.lastIndexOf(".");
  const ext = dot === -1 ? "" : name.slice(dot).toLowerCase();

  let text = "";

  if (ext === ".txt" || ext === ".md" || ext === ".csv") {
    text = await file.text();
  } else if (ext === ".docx") {
    const buffer = await file.arrayBuffer();
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    text = result.value ?? "";
  } else if (ext === ".pdf") {
    const buffer = await file.arrayBuffer();
    const pdfjs = await import("pdfjs-dist");
    if (!pdfjs.GlobalWorkerOptions.workerSrc) {
      pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
    }
    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
    const doc = await loadingTask.promise;
    const pageCount = Math.min(doc.numPages, MAX_PDF_PAGES);
    const parts: string[] = [];
    for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
      const page = await doc.getPage(pageNum);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ");
      parts.push(pageText);
    }
    text = parts.join("\n");
  } else {
    throw new Error("Unsupported file format. Upload a .pdf, .docx, .csv, .txt, or .md file.");
  }

  const cleaned = text.trim();
  if (!cleaned) {
    throw new Error("No readable text could be extracted from this file.");
  }

  const truncated = cleaned.length > MAX_EXTRACTED_CHARS;
  return {
    filename: name,
    extension: ext,
    text: truncated ? cleaned.slice(0, MAX_EXTRACTED_CHARS) : cleaned,
    truncated,
  };
}
