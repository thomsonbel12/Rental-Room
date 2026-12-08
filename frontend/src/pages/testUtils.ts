import { screen, within } from '@testing-library/react'
import { vi } from 'vitest'

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>

// Mock fetch: handlers are keyed by "METHOD /path?query"; unknown routes fail the test loudly.
export function mockApi(routes: Record<string, Handler>) {
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${url}`
    const handler = routes[key]
    if (!handler) throw new Error(`Unexpected request: ${key}`)
    return handler(url, init)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

// Mỗi <td> phải có data-label trùng chữ tiêu đề cột (CSS dùng nó để hiện nhãn trên điện thoại)
export function cellLabelsMatchHeaders(table: HTMLElement): { labels: string[]; headers: string[] } {
  const headers = Array.from(table.querySelectorAll('th')).map((th) => th.textContent ?? '')
  const labels = Array.from(table.querySelectorAll('tbody tr:first-child td')).map(
    (td) => td.getAttribute('data-label') ?? '(missing)',
  )
  return { labels, headers }
}

// Body JSON của lần gọi fetch đầu tiên khớp "METHOD url"
export function sentBody(fetchMock: ReturnType<typeof mockApi>, method: string, url: string) {
  const call = fetchMock.mock.calls.find(([u, init]) => u === url && init?.method === method)
  const body = call?.[1]?.body
  return typeof body === 'string' ? JSON.parse(body) : undefined
}

// Chỉ cần vài hàm này nên nhận cả userEvent trực tiếp lẫn userEvent.setup()
type UserEvent = {
  click(element: Element): Promise<void>
  clear(element: Element): Promise<void>
  type(element: Element, text: string): Promise<void>
}

// Mở MonthInput, bấm Năm trước/Năm sau tới đúng năm rồi bấm tháng. period dạng 'YYYY-MM'.
export async function pickMonth(user: UserEvent, trigger: HTMLElement, period: string) {
  const [year, month] = period.split('-').map(Number)
  await user.click(trigger)
  const dialog = screen.getByRole('dialog', { name: 'Chọn tháng' })
  let shown = Number(dialog.querySelector('strong')?.textContent)
  while (shown !== year) {
    const name = shown > year ? 'Năm trước' : 'Năm sau'
    await user.click(within(dialog).getByRole('button', { name }))
    shown += shown > year ? -1 : 1
  }
  await user.click(within(dialog).getByRole('button', { name: `Tháng ${month}/${year}` }))
}

// Xoá ô DateInput rồi gõ ngày dạng dd/mm/yyyy. iso dạng 'YYYY-MM-DD'.
export async function typeDate(user: UserEvent, input: HTMLElement, iso: string) {
  const [year, month, day] = iso.split('-')
  await user.clear(input)
  await user.type(input, `${day}/${month}/${year}`)
}
