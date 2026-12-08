import { apiFetch } from './client'
import type { ExpenseRequest, ExpenseResponse, Period } from './types'

export function listExpenses(period: Period) {
  return apiFetch<ExpenseResponse[]>(`/api/expenses?period=${period}`)
}

export function createExpense(req: ExpenseRequest) {
  return apiFetch<ExpenseResponse>('/api/expenses', { method: 'POST', body: JSON.stringify(req) })
}

export function deleteExpense(id: number) {
  return apiFetch<void>(`/api/expenses/${id}`, { method: 'DELETE' })
}
