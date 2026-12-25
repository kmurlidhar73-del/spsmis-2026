// A tiny, self-contained PDF writer (no library). It supports what the
// sanction letters need: A4 pages, Helvetica and Helvetica-Bold text, lines,
// rectangles and word wrapping. Text is Latin-1; any other character is
// written as "?".

export const PAGE_W = 595.28
export const PAGE_H = 841.89

// Helvetica character widths (per 1000 units) for ASCII 32..126.
const regularWidths = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278,
  278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584,
  584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556,
  833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278,
  278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222,
  500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500,
  500, 334, 260, 334, 584,
]

const boldWidths = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278,
  278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584,
  584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611,
  833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333,
  278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278,
  556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556,
  500, 389, 280, 389, 584,
]

export type Font = 'regular' | 'bold'

function clean(text: string): string {
  let out = ''

  for (const char of text) {
    const code = char.charCodeAt(0)

    out += code >= 32 && code <= 255 && code !== 127 ? char : code === 9 ? ' ' : '?'
  }

  return out
}

export function textWidth(text: string, size: number, font: Font = 'regular') {
  const table = font === 'bold' ? boldWidths : regularWidths
  let total = 0

  for (const char of clean(text)) {
    const code = char.charCodeAt(0)

    total += code >= 32 && code <= 126 ? table[code - 32] : 556
  }

  return (total * size) / 1000
}

// Split text into lines no wider than `width` points.
export function wrapText(
  text: string,
  width: number,
  size: number,
  font: Font = 'regular'
): string[] {
  const lines: string[] = []

  for (const paragraph of clean(text).split('\n')) {
    let line = ''

    for (const word of paragraph.split(' ')) {
      const trial = line ? `${line} ${word}` : word

      if (line && textWidth(trial, size, font) > width) {
        lines.push(line)
        line = word
      } else {
        line = trial
      }
    }

    lines.push(line)
  }

  return lines
}

function escapeText(text: string) {
  return clean(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function num(value: number) {
  return value.toFixed(2)
}

export class PdfPage {
  ops: string[] = []

  // (x, y) is measured from the TOP-left corner of the page, in points.
  text(
    text: string,
    x: number,
    y: number,
    size: number,
    font: Font = 'regular'
  ) {
    const name = font === 'bold' ? 'F2' : 'F1'

    this.ops.push(
      `BT /${name} ${num(size)} Tf ${num(x)} ${num(PAGE_H - y)} Td (${escapeText(text)}) Tj ET`
    )
  }

  line(x1: number, y1: number, x2: number, y2: number, width = 0.6) {
    this.ops.push(
      `${num(width)} w ${num(x1)} ${num(PAGE_H - y1)} m ${num(x2)} ${num(PAGE_H - y2)} l S`
    )
  }

  rect(x: number, y: number, w: number, h: number, width = 0.6) {
    this.ops.push(
      `${num(width)} w ${num(x)} ${num(PAGE_H - y - h)} ${num(w)} ${num(h)} re S`
    )
  }
}

export class PdfDocument {
  pages: PdfPage[] = []

  addPage() {
    const page = new PdfPage()

    this.pages.push(page)

    return page
  }

  build(): Uint8Array {
    const objects: string[] = []
    // 1 catalog, 2 pages, 3 regular font, 4 bold font, then page + content.
    const kids: number[] = []

    objects[1] = '<< /Type /Catalog /Pages 2 0 R >>'
    objects[3] =
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
    objects[4] =
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'

    this.pages.forEach((page, index) => {
      const pageId = 5 + index * 2
      const contentId = pageId + 1
      const stream = page.ops.join('\n')

      kids.push(pageId)
      objects[pageId] =
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(PAGE_W)} ${num(PAGE_H)}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`
      objects[contentId] =
        `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
    })

    objects[2] =
      `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map((id) => `${id} 0 R`).join(' ')}] >>`

    let out = '%PDF-1.4\n'
    const offsets: number[] = []

    for (let id = 1; id < objects.length; id += 1) {
      offsets[id] = out.length
      out += `${id} 0 obj\n${objects[id]}\nendobj\n`
    }

    const xref = out.length

    out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`

    for (let id = 1; id < objects.length; id += 1) {
      out += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
    }

    out += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`

    // Every character is Latin-1, so one character = one byte.
    const bytes = new Uint8Array(out.length)

    for (let index = 0; index < out.length; index += 1) {
      bytes[index] = out.charCodeAt(index) & 255
    }

    return bytes
  }
}
