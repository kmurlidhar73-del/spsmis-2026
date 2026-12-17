import JSZip from 'jszip'

// A small, self-contained writer for .xlsx files (Excel). It supports what
// the estimate download needs: several sheets, text, numbers, live formulas
// (with a stored result so previews show numbers), fonts, fills, borders,
// number formats, merged cells, column widths, row heights, page setup and
// one picture per sheet.

export type Style = {
  bold?: boolean
  italic?: boolean
  size?: number
  color?: string // RGB hex without '#', e.g. '173A32'
  fill?: string // RGB hex without '#'
  align?: 'left' | 'center' | 'right'
  valign?: 'top' | 'center' | 'bottom'
  wrap?: boolean
  // Thin border on all four sides.
  border?: boolean
  // Excel number format code, e.g. '#,##0.00'.
  numFmt?: string
}

export type CellInput = {
  // Text or number typed in the cell.
  value?: string | number
  // Formula without the leading '='. The stored result is `value`.
  formula?: string
  style?: Style
}

export type SheetImage = {
  png: Uint8Array
  // Top-left cell (0-based column and row) and size in pixels.
  col: number
  row: number
  widthPx: number
  heightPx: number
}

export type Sheet = {
  name: string
  cells: Map<string, CellInput>
  colWidths: Map<number, number> // 1-based column -> width in characters
  rowHeights: Map<number, number> // 1-based row -> height in points
  merges: string[]
  landscape: boolean
  image: SheetImage | null
}

export function newSheet(name: string, landscape = false): Sheet {
  return {
    name,
    cells: new Map(),
    colWidths: new Map(),
    rowHeights: new Map(),
    merges: [],
    landscape,
    image: null,
  }
}

export function columnLetter(column: number): string {
  let letters = ''
  let rest = column

  while (rest > 0) {
    const remainder = (rest - 1) % 26

    letters = String.fromCharCode(65 + remainder) + letters
    rest = Math.floor((rest - 1) / 26)
  }

  return letters
}

export function cellRef(column: number, row: number): string {
  return `${columnLetter(column)}${row}`
}

export function setCell(
  sheet: Sheet,
  column: number,
  row: number,
  input: CellInput
): void {
  sheet.cells.set(cellRef(column, row), input)
}

// Merge a block of cells. The style is applied to every cell of the block so
// borders and fills show on the whole merged area.
export function mergeCells(
  sheet: Sheet,
  fromColumn: number,
  fromRow: number,
  toColumn: number,
  toRow: number,
  input: CellInput
): void {
  for (let row = fromRow; row <= toRow; row += 1) {
    for (let column = fromColumn; column <= toColumn; column += 1) {
      if (row === fromRow && column === fromColumn) {
        setCell(sheet, column, row, input)
      } else {
        setCell(sheet, column, row, { style: input.style })
      }
    }
  }

  if (fromColumn !== toColumn || fromRow !== toRow) {
    sheet.merges.push(
      `${cellRef(fromColumn, fromRow)}:${cellRef(toColumn, toRow)}`
    )
  }
}

// ---- XML helpers -------------------------------------------------------

function escapeXml(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function numberText(value: number): string {
  return Number.isFinite(value) ? String(value) : '0'
}

// ---- styles ------------------------------------------------------------

class StyleBook {
  private fonts: string[] = []
  private fills: string[] = []
  private borders: string[] = []
  private numFmts: string[] = []
  private xfs: string[] = []
  private xfIndex = new Map<string, number>()

  constructor() {
    // Excel requires these defaults at fixed positions.
    this.fonts.push(this.fontXml({}))
    this.fills.push('<fill><patternFill patternType="none"/></fill>')
    this.fills.push('<fill><patternFill patternType="gray125"/></fill>')
    this.borders.push(
      '<border><left/><right/><top/><bottom/><diagonal/></border>'
    )
    this.xfs.push('<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>')
    this.xfIndex.set('{}', 0)
  }

  private fontXml(style: Style): string {
    return (
      '<font>' +
      (style.bold ? '<b/>' : '') +
      (style.italic ? '<i/>' : '') +
      `<sz val="${style.size ?? 11}"/>` +
      `<color rgb="FF${style.color ?? '000000'}"/>` +
      '<name val="Calibri"/>' +
      '<family val="2"/>' +
      '</font>'
    )
  }

  private indexOf(list: string[], xml: string): number {
    const found = list.indexOf(xml)

    if (found >= 0) return found

    list.push(xml)

    return list.length - 1
  }

  styleId(style: Style | undefined): number {
    if (!style) return 0

    const key = JSON.stringify(style)
    const known = this.xfIndex.get(key)

    if (known !== undefined) return known

    const fontId = this.indexOf(this.fonts, this.fontXml(style))
    const fillId = style.fill
      ? this.indexOf(
          this.fills,
          `<fill><patternFill patternType="solid"><fgColor rgb="FF${style.fill}"/><bgColor indexed="64"/></patternFill></fill>`
        )
      : 0
    const edge = '<{0} style="thin"><color rgb="FF333333"/></{0}>'
    const borderId = style.border
      ? this.indexOf(
          this.borders,
          '<border>' +
            ['left', 'right', 'top', 'bottom']
              .map((side) => edge.replace(/\{0\}/g, side))
              .join('') +
            '<diagonal/></border>'
        )
      : 0

    let numFmtId = 0

    if (style.numFmt) {
      const index = this.indexOf(
        this.numFmts,
        escapeXml(style.numFmt)
      )

      numFmtId = 164 + index
    }

    const alignment =
      '<alignment' +
      (style.align ? ` horizontal="${style.align}"` : '') +
      ` vertical="${style.valign ?? 'center'}"` +
      (style.wrap ? ' wrapText="1"' : '') +
      '/>'

    const xf =
      `<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" ` +
      `borderId="${borderId}" xfId="0" applyFont="1" applyFill="1" ` +
      `applyBorder="1" applyAlignment="1"` +
      (numFmtId ? ' applyNumberFormat="1"' : '') +
      `>${alignment}</xf>`

    this.xfs.push(xf)
    this.xfIndex.set(key, this.xfs.length - 1)

    return this.xfs.length - 1
  }

  xml(): string {
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      (this.numFmts.length > 0
        ? `<numFmts count="${this.numFmts.length}">` +
          this.numFmts
            .map(
              (code, index) =>
                `<numFmt numFmtId="${164 + index}" formatCode="${code}"/>`
            )
            .join('') +
          '</numFmts>'
        : '') +
      `<fonts count="${this.fonts.length}">${this.fonts.join('')}</fonts>` +
      `<fills count="${this.fills.length}">${this.fills.join('')}</fills>` +
      `<borders count="${this.borders.length}">${this.borders.join('')}</borders>` +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      `<cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs>` +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '</styleSheet>'
    )
  }
}

// ---- sheet xml ---------------------------------------------------------

function parseRef(ref: string): { column: number; row: number } {
  const match = /^([A-Z]+)(\d+)$/.exec(ref)

  if (!match) return { column: 1, row: 1 }

  let column = 0

  for (const letter of match[1]) {
    column = column * 26 + (letter.charCodeAt(0) - 64)
  }

  return { column, row: Number(match[2]) }
}

function sheetXml(
  sheet: Sheet,
  styles: StyleBook,
  hasImage: boolean
): string {
  const byRow = new Map<number, { column: number; ref: string }[]>()
  let maxColumn = 1
  let maxRow = 1

  for (const ref of sheet.cells.keys()) {
    const { column, row } = parseRef(ref)

    maxColumn = Math.max(maxColumn, column)
    maxRow = Math.max(maxRow, row)

    const list = byRow.get(row) ?? []

    list.push({ column, ref })
    byRow.set(row, list)
  }

  for (const row of sheet.rowHeights.keys()) maxRow = Math.max(maxRow, row)

  const rows: string[] = []

  for (let row = 1; row <= maxRow; row += 1) {
    const list = (byRow.get(row) ?? []).sort((a, b) => a.column - b.column)
    const height = sheet.rowHeights.get(row)

    if (list.length === 0 && height === undefined) continue

    const cells = list
      .map(({ ref }) => {
        const input = sheet.cells.get(ref) as CellInput
        const s = styles.styleId(input.style)
        const attr = s ? ` s="${s}"` : ''

        if (input.formula !== undefined) {
          const f = `<f>${escapeXml(input.formula)}</f>`

          if (typeof input.value === 'number') {
            return `<c r="${ref}"${attr}>${f}<v>${numberText(input.value)}</v></c>`
          }

          if (typeof input.value === 'string') {
            return `<c r="${ref}"${attr} t="str">${f}<v>${escapeXml(input.value)}</v></c>`
          }

          return `<c r="${ref}"${attr}>${f}</c>`
        }

        if (typeof input.value === 'number') {
          return `<c r="${ref}"${attr}><v>${numberText(input.value)}</v></c>`
        }

        if (typeof input.value === 'string' && input.value !== '') {
          return `<c r="${ref}"${attr} t="inlineStr"><is><t xml:space="preserve">${escapeXml(input.value)}</t></is></c>`
        }

        return `<c r="${ref}"${attr}/>`
      })
      .join('')

    const heightAttr =
      height !== undefined ? ` ht="${height}" customHeight="1"` : ''

    rows.push(`<row r="${row}"${heightAttr}>${cells}</row>`)
  }

  const cols =
    sheet.colWidths.size > 0
      ? '<cols>' +
        [...sheet.colWidths.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(
            ([column, width]) =>
              `<col min="${column}" max="${column}" width="${width}" customWidth="1"/>`
          )
          .join('') +
        '</cols>'
      : ''

  const merges =
    sheet.merges.length > 0
      ? `<mergeCells count="${sheet.merges.length}">` +
        sheet.merges.map((ref) => `<mergeCell ref="${ref}"/>`).join('') +
        '</mergeCells>'
      : ''

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
    `<dimension ref="A1:${cellRef(maxColumn, maxRow)}"/>` +
    '<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="15"/>' +
    cols +
    `<sheetData>${rows.join('')}</sheetData>` +
    merges +
    '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>' +
    `<pageSetup paperSize="9" orientation="${sheet.landscape ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>` +
    (hasImage ? '<drawing r:id="rId1"/>' : '') +
    '</worksheet>'
  )
}

function drawingXml(image: SheetImage): string {
  const emu = (pixels: number) => Math.round(pixels * 9525)

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" ' +
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<xdr:oneCellAnchor>' +
    `<xdr:from><xdr:col>${image.col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${image.row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>` +
    `<xdr:ext cx="${emu(image.widthPx)}" cy="${emu(image.heightPx)}"/>` +
    '<xdr:pic>' +
    '<xdr:nvPicPr><xdr:cNvPr id="2" name="Drawing"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>' +
    '<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>' +
    `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(image.widthPx)}" cy="${emu(image.heightPx)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>` +
    '</xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>'
  )
}

// ---- the whole file ----------------------------------------------------

export async function buildWorkbook(sheets: Sheet[]): Promise<Uint8Array> {
  const zip = new JSZip()
  const styles = new StyleBook()
  const imageSheets: number[] = []

  const sheetFiles = sheets.map((sheet, index) => {
    const hasImage = sheet.image !== null

    if (hasImage) imageSheets.push(index)

    return sheetXml(sheet, styles, hasImage)
  })

  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Default Extension="png" ContentType="image/png"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets
        .map(
          (_, index) =>
            `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
        )
        .join('') +
      imageSheets
        .map(
          (index) =>
            `<Override PartName="/xl/drawings/drawing${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`
        )
        .join('') +
      '</Types>'
  )

  zip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>'
  )

  zip.file(
    'xl/workbook.xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<bookViews><workbookView/></bookViews>' +
      '<sheets>' +
      sheets
        .map(
          (sheet, index) =>
            `<sheet name="${escapeXml(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`
        )
        .join('') +
      '</sheets>' +
      '<calcPr calcId="191029" fullCalcOnLoad="1"/>' +
      '</workbook>'
  )

  zip.file(
    'xl/_rels/workbook.xml.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets
        .map(
          (_, index) =>
            `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`
        )
        .join('') +
      `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      '</Relationships>'
  )

  sheetFiles.forEach((xml, index) => {
    zip.file(`xl/worksheets/sheet${index + 1}.xml`, xml)
  })

  imageSheets.forEach((index) => {
    const image = sheets[index].image as SheetImage
    const number = index + 1

    zip.file(
      `xl/worksheets/_rels/sheet${number}.xml.rels`,
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${number}.xml"/>` +
        '</Relationships>'
    )
    zip.file(`xl/drawings/drawing${number}.xml`, drawingXml(image))
    zip.file(
      `xl/drawings/_rels/drawing${number}.xml.rels`,
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${number}.png"/>` +
        '</Relationships>'
    )
    zip.file(`xl/media/image${number}.png`, image.png)
  })

  // Styles are written last because the sheets add styles while they build.
  zip.file('xl/styles.xml', styles.xml())

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}
