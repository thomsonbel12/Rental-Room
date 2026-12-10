import { describe, expect, it } from 'vitest'
import type { MonthReport, RoomReport, YearlyReportResponse } from '../api/types'
import { axisBounds, MIN_AXIS_SIDE_SHARE, niceMax, tipAnchor } from './chart'
import { yearlyMonthsCsv, yearlyRoomsCsv } from './exports'
import {
  isEmptyReport,
  monthLabel,
  REPORT_MAX_YEAR,
  REPORT_MIN_YEAR,
  revenueMonths,
  sortRooms,
  yearInVietnam,
  yearOptions,
} from './reports'

function month(period: string, over: Partial<MonthReport> = {}): MonthReport {
  return {
    period,
    invoicedTotal: 0,
    paidTotal: 0,
    unpaidTotal: 0,
    expenseTotal: 0,
    profit: 0,
    occupiedRooms: 0,
    totalRooms: 0,
    occupancyPercent: 0,
    ...over,
  }
}

function room(roomId: number, roomCode: string, paidTotal: number, over: Partial<RoomReport> = {}): RoomReport {
  return { roomId, roomCode, invoicedTotal: paidTotal, paidTotal, unpaidTotal: 0, monthsInvoiced: 1, ...over }
}

function report(months: MonthReport[], rooms: RoomReport[] = []): YearlyReportResponse {
  return {
    year: 2026,
    months,
    rooms,
    totals: { invoicedTotal: 0, paidTotal: 0, unpaidTotal: 0, expenseTotal: 0, profit: 0, averageOccupancyPercent: 0 },
  }
}

const TWELVE = Array.from({ length: 12 }, (_, i) => month(`2026-${String(i + 1).padStart(2, '0')}`))

describe('chart axis', () => {
  it('rounds the top of the axis up to 1, 2 or 5 × 10^n', () => {
    expect(niceMax(0)).toBe(0)
    expect(niceMax(7)).toBe(10)
    expect(niceMax(1_200_000)).toBe(2_000_000)
    expect(niceMax(3_000_000)).toBe(5_000_000)
    expect(niceMax(5_000_000)).toBe(5_000_000)
  })

  it('keeps zero on the axis and extends below it only for negative values', () => {
    expect(axisBounds([0, 0])).toEqual({ top: 0, bottom: 0 })
    expect(axisBounds([1_200_000, 300_000])).toEqual({ top: 2_000_000, bottom: 0 })
    expect(axisBounds([1_200_000, -300_000])).toEqual({ top: 2_000_000, bottom: -500_000 })
    expect(axisBounds([-300_000])).toEqual({ top: 0, bottom: -500_000 })
  })

  it('keeps the zero line away from both ends, so its "0" label never collides with the end labels', () => {
    // a tiny loss next to big numbers: the negative side is widened to a round fifth of the top
    expect(axisBounds([50_000_000, -200_000])).toEqual({ top: 50_000_000, bottom: -10_000_000 })
    // and the other way round
    expect(axisBounds([100_000, -20_000_000])).toEqual({ top: 5_000_000, bottom: -20_000_000 })
    for (const values of [[50_000_000, -1], [1, -50_000_000], [37_000_000, -900_000], [8, -3]]) {
      const { top, bottom } = axisBounds(values)
      const zeroFromBottom = -bottom / (top - bottom)
      expect(zeroFromBottom).toBeGreaterThanOrEqual(MIN_AXIS_SIDE_SHARE / (1 + MIN_AXIS_SIDE_SHARE) - 1e-9)
      expect(1 - zeroFromBottom).toBeGreaterThanOrEqual(MIN_AXIS_SIDE_SHARE / (1 + MIN_AXIS_SIDE_SHARE) - 1e-9)
    }
  })
})

describe('chart tip anchor', () => {
  it('anchors the first third left, the middle third centered and the last third right', () => {
    const anchors = Array.from({ length: 12 }, (_, i) => tipAnchor(i, 12))
    expect(anchors.slice(0, 4)).toEqual(Array(4).fill('left-0'))
    expect(anchors.slice(4, 8)).toEqual(Array(4).fill('left-1/2 -translate-x-1/2'))
    expect(anchors.slice(8)).toEqual(Array(4).fill('right-0'))
  })
})

describe('reports', () => {
  it('labels months short: T1..T12', () => {
    expect(monthLabel('2026-01')).toBe('T1')
    expect(monthLabel('2026-12')).toBe('T12')
  })

  it('maps months to the revenue chart: collected = paid, outstanding = unpaid', () => {
    expect(revenueMonths([month('2026-03', { paidTotal: 3, unpaidTotal: 2, invoicedTotal: 5 })])).toEqual([
      { period: '2026-03', collected: 3, outstanding: 2 },
    ])
  })

  it('sorts rooms by paid total (ties by room code), either direction', () => {
    const rooms = [room(1, 'P102', 500), room(2, 'P101', 900), room(3, 'P103', 500)]
    expect(sortRooms(rooms, 'paid', 'desc').map((r) => r.roomCode)).toEqual(['P101', 'P102', 'P103'])
    expect(sortRooms(rooms, 'paid', 'asc').map((r) => r.roomCode)).toEqual(['P102', 'P103', 'P101'])
    // does not mutate the input
    expect(rooms.map((r) => r.roomCode)).toEqual(['P102', 'P101', 'P103'])
  })

  it('sorts rooms by unpaid total or by room code', () => {
    const rooms = [
      room(1, 'P102', 500, { unpaidTotal: 100 }),
      room(2, 'P101', 900, { unpaidTotal: 300 }),
      room(3, 'P103', 500, { unpaidTotal: 100 }),
    ]
    expect(sortRooms(rooms, 'unpaid', 'desc').map((r) => r.roomCode)).toEqual(['P101', 'P102', 'P103'])
    expect(sortRooms(rooms, 'code', 'asc').map((r) => r.roomCode)).toEqual(['P101', 'P102', 'P103'])
    expect(sortRooms(rooms, 'code', 'desc').map((r) => r.roomCode)).toEqual(['P103', 'P102', 'P101'])
  })

  // Năm mặc định theo giờ Việt Nam (như Clock của backend): 31/12 17:00 UTC đã là năm sau ở Việt Nam
  it('reads the year in Asia/Ho_Chi_Minh', () => {
    expect(yearInVietnam(new Date('2026-12-31T16:59:00Z'))).toBe(2026)
    expect(yearInVietnam(new Date('2026-12-31T17:00:00Z'))).toBe(2027)
  })

  it('offers years around the current one, always including the selected year, within 2000..2100', () => {
    expect(yearOptions(2026, 2026)).toEqual([2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016])
    expect(yearOptions(2005, 2026).at(-1)).toBe(2005)
    expect(yearOptions(2030, 2026)[0]).toBe(2030)
    expect(yearOptions(2100, 2100)[0]).toBe(REPORT_MAX_YEAR)
    expect(yearOptions(2003, 2003).at(-1)).toBe(REPORT_MIN_YEAR)
  })

  it('is empty when no month has money or occupancy', () => {
    expect(isEmptyReport(report(TWELVE))).toBe(true)
    expect(isEmptyReport(report(TWELVE, [room(1, 'P101', 0, { monthsInvoiced: 0 })]))).toBe(true)
    expect(isEmptyReport(report([...TWELVE.slice(0, 11), month('2026-12', { expenseTotal: 1 })]))).toBe(false)
    expect(isEmptyReport(report([month('2026-01', { occupiedRooms: 1 })]))).toBe(false)
    expect(isEmptyReport(report([month('2026-01', { invoicedTotal: 1 })]))).toBe(false)
    expect(isEmptyReport(report([month('2026-01', { occupancyPercent: null })]))).toBe(true)
  })
})

describe('yearly CSV', () => {
  it('lists the twelve months then a whole-year row, money as integers', () => {
    const data: YearlyReportResponse = {
      year: 2026,
      months: [
        month('2026-01', {
          invoicedTotal: 5_000_000,
          paidTotal: 3_000_000,
          unpaidTotal: 2_000_000,
          expenseTotal: 3_500_000,
          profit: -500_000,
          occupiedRooms: 3,
          totalRooms: 4,
          occupancyPercent: 75,
        }),
      ],
      rooms: [],
      totals: {
        invoicedTotal: 5_000_000,
        paidTotal: 3_000_000,
        unpaidTotal: 2_000_000,
        expenseTotal: 3_500_000,
        profit: -500_000,
        averageOccupancyPercent: 75,
      },
    }
    expect(yearlyMonthsCsv(data).split('\r\n')).toEqual([
      '﻿Tháng,Tổng hoá đơn,Đã thu,Còn nợ,Chi phí,Lãi / lỗ,Phòng có người thuê,Tổng số phòng,Lấp đầy (%)',
      '2026-01,5000000,3000000,2000000,3500000,-500000,3,4,75',
      'Cả năm 2026,5000000,3000000,2000000,3500000,-500000,,,75',
    ])
  })

  it('leaves the occupancy of months not yet reached empty', () => {
    const data = report([month('2026-12', { totalRooms: 4, occupancyPercent: null })])
    expect(yearlyMonthsCsv(data).split('\r\n')[1]).toBe('2026-12,0,0,0,0,0,0,4,')
  })

  it('lists rooms in the given order', () => {
    const rooms = [room(2, 'P101', 900, { invoicedTotal: 1000, unpaidTotal: 100, monthsInvoiced: 2 }), room(1, 'P102', 0)]
    expect(yearlyRoomsCsv(rooms).split('\r\n')).toEqual([
      '﻿Phòng,Số tháng có hoá đơn,Tổng hoá đơn,Đã thu,Còn nợ',
      'P101,2,1000,900,100',
      'P102,1,0,0,0',
    ])
  })
})
