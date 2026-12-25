import { buildWorkbook } from './xlsxWriter'
import { RUPEE, buildParticipantSheet } from './excelCommon'
import type { ExportData } from './excelCommon'
import {
  basicDetailEnd,
  basicDetailStart,
  buildBasicDetailSheet,
  buildInputSheet,
  num,
  typed,
  workDetailLines,
} from './excelParts'

// Excel download of a SIMPLE structure (Plantation, Grass Development,
// Vegetables, Underground Dyke, Central Exit, Ground Water Management,
// Irrigation Management). These have only the typed Estimated Amount, so
// the workbook has: Input Sheet, Basic Detail and Participant List.

export async function buildSimpleExcel(
  inputs: { latitude: string; longitude: string; estimatedAmount: string },
  data: ExportData
): Promise<Uint8Array> {
  const amount = num(inputs.estimatedAmount)

  const { sheet: inputSheet, ref } = buildInputSheet(
    [
      workDetailLines(inputs, data),
      {
        title: 'B. Estimate',
        lines: [
          {
            key: 'amount',
            label: 'Estimated Amount (typed)',
            unit: '₹',
            kind: 'number',
            value: typed(inputs.estimatedAmount),
            numFmt: RUPEE,
          },
        ],
      },
    ],
    data
  )

  const basic = buildBasicDetailSheet(
    [
      ...basicDetailStart(
        data,
        ref,
        { cell: ref.amount, value: amount },
        RUPEE
      ),
      ...basicDetailEnd(inputs, ref),
    ],
    data
  )

  return buildWorkbook([inputSheet, basic, buildParticipantSheet(data)])
}
