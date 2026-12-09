import { afterEach, describe, expect, it, vi } from 'vitest'
import { csvDate, downloadCsv, toCsv, type CsvColumn } from './csv'

const BOM = '﻿'

interface Row {
  name: string
  amount: number
}

const columns: CsvColumn<Row>[] = [
  { header: 'Tên', value: (r) => r.name },
  { header: 'Số tiền', value: (r) => r.amount },
]

describe('toCsv', () => {
  it('starts with a UTF-8 BOM, joins lines with CRLF and keeps Vietnamese text as is', () => {
    expect(toCsv([{ name: 'Nguyễn Văn An', amount: 2500000 }], columns)).toBe(
      `${BOM}Tên,Số tiền\r\nNguyễn Văn An,2500000`,
    )
  })

  it('only has the header line when there are no rows', () => {
    expect(toCsv([], columns)).toBe(`${BOM}Tên,Số tiền`)
  })

  it('quotes cells with commas, quotes, line breaks or edge spaces and doubles inner quotes', () => {
    const rows = [
      { name: 'Sửa vòi, thay ống', amount: 1 },
      { name: 'Ống "Bình Minh"', amount: 2 },
      { name: 'Dòng 1\nDòng 2', amount: 3 },
      { name: 'a\r\nb', amount: 4 },
      { name: ' cách đầu', amount: 5 },
    ]
    expect(toCsv(rows, columns).split('\r\n').slice(1)).toEqual([
      '"Sửa vòi, thay ống",1',
      '"Ống ""Bình Minh""",2',
      '"Dòng 1\nDòng 2",3',
      '"a',
      'b",4',
      '" cách đầu",5',
    ])
  })

  it('guards text cells that a spreadsheet would run as a formula', () => {
    const rows = ['=SUM(A1)', '+1+1', '-5', '@cmd', '\t=x', '\r=x', '+84=1'].map((name) => ({ name, amount: 0 }))
    expect(
      toCsv(rows, [{ header: 'x', value: (r) => r.name }])
        .split('\r\n')
        .slice(1),
    ).toEqual(["'=SUM(A1)", "'+1+1", "'-5", "'@cmd", "'\t=x", `"'\r=x"`, "'+84=1"])
  })

  it('leaves phone numbers and ID numbers as plain text (no apostrophe, leading 0 kept)', () => {
    const rows = ['+84901234567', '+84 901 234 567', '0912345678', '079200001234'].map((name) => ({ name, amount: 0 }))
    expect(
      toCsv(rows, [{ header: 'SĐT', value: (r) => r.name }])
        .split('\r\n')
        .slice(1),
    ).toEqual(['+84901234567', '+84 901 234 567', '0912345678', '079200001234'])
  })

  it('rounds non-integer numbers and leaves NaN / Infinity empty', () => {
    const out = toCsv([0.4, 2.5, -2.5, 1500000.6, Number.NaN, Number.POSITIVE_INFINITY, -Infinity], [
      { header: 'n', value: (n) => n },
    ])
    expect(out.split('\r\n').slice(1)).toEqual(['0', '3', '-2', '1500001', '', '', ''])
  })

  it('guards and quotes in the same cell', () => {
    expect(toCsv([{ name: '=1,2', amount: 0 }], [{ header: 'x', value: (r) => r.name }])).toBe(`${BOM}x\r\n"'=1,2"`)
  })

  it('writes money as plain integers, negative numbers too (no guard), and null / undefined as empty cells', () => {
    const out = toCsv(
      [{ name: 'Lỗ', amount: -150000 }],
      [
        { header: 'Tên', value: (r) => r.name },
        { header: 'Lãi', value: (r) => r.amount },
        { header: 'Ghi chú', value: () => null },
        { header: 'Khác', value: () => undefined },
      ],
    )
    expect(out).toBe(`${BOM}Tên,Lãi,Ghi chú,Khác\r\nLỗ,-150000,,`)
  })

  it('also guards and quotes the header', () => {
    expect(toCsv([], [{ header: 'a,b', value: () => '' }, { header: '=h', value: () => '' }])).toBe(`${BOM}"a,b",'=h`)
  })
})

describe('csvDate', () => {
  it('writes dates as yyyy-MM-dd (date-times keep only the date), empty for null', () => {
    expect(csvDate('2026-11-05')).toBe('2026-11-05')
    expect(csvDate('2026-11-05T09:30:00')).toBe('2026-11-05')
    expect(csvDate(null)).toBe('')
  })
})

describe('downloadCsv', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('clicks a temporary download link for a CSV blob, then removes it and revokes the URL', async () => {
    const createObjectURL = vi.fn(() => 'blob:csv-1')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL })
    const clicked: HTMLAnchorElement[] = []
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this)
    })

    downloadCsv('hoa-don-2026-11.csv', `${BOM}a,b`)

    expect(click).toHaveBeenCalledTimes(1)
    const link = clicked[0]
    expect(link.download).toBe('hoa-don-2026-11.csv')
    expect(link.href).toBe('blob:csv-1')
    expect(link.isConnected).toBe(false)
    const blob = (createObjectURL.mock.calls[0] as unknown as [Blob])[0]
    expect(blob.type).toBe('text/csv;charset=utf-8')
    // Byte đầu là BOM UTF-8 (Blob.text() tự bỏ BOM nên so từng byte)
    const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()))
    expect(bytes).toEqual([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('a,b')])
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:csv-1')
  })
})
