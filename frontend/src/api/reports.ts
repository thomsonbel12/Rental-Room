import { apiFetch } from './client'
import type { YearlyReportResponse } from './types'

export function getYearlyReport(year: number) {
  return apiFetch<YearlyReportResponse>(`/api/reports/yearly?year=${year}`)
}