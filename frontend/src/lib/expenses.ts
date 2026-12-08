import type { ExpenseCategory } from '../api/types'

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  REPAIR: 'Sửa chữa',
  UTILITY: 'Điện nước tổng',
  INTERNET: 'Internet',
  OTHER: 'Khác',
}

export const EXPENSE_CATEGORIES = Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]
