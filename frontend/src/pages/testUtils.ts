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
