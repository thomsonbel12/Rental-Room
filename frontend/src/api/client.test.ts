import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiFetch } from './client'

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('apiFetch', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('throws ApiError with the backend message and status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ message: 'Mã phòng P101 đã tồn tại' }, 409)),
    )

    const error = await apiFetch('/api/rooms').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toBe('Mã phòng P101 đã tồn tại')
    expect((error as ApiError).status).toBe(409)
  })

  it('sends JSON with a JSON Content-Type but leaves FormData to the browser', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => jsonResponse({}, 200))
    vi.stubGlobal('fetch', fetchMock)

    await apiFetch('/api/rooms', { method: 'POST', body: '{}' })
    await apiFetch('/api/tenants/1/documents', { method: 'POST', body: new FormData() })

    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('Content-Type')).toBe('application/json')
    expect(new Headers(fetchMock.mock.calls[1][1].headers).has('Content-Type')).toBe(false)
  })

  it('marks every non-GET request with X-Requested-With (CSRF guard of the backend), not GETs', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => jsonResponse({}, 200))
    vi.stubGlobal('fetch', fetchMock)

    await apiFetch('/api/rooms')
    await apiFetch('/api/documents/1', { method: 'DELETE' })
    await apiFetch('/api/tenants/1/documents', { method: 'POST', body: new FormData() })

    const header = (i: number) => new Headers(fetchMock.mock.calls[i][1].headers).get('X-Requested-With')
    expect(header(0)).toBeNull()
    expect(header(1)).toBe('rental-room')
    expect(header(2)).toBe('rental-room')
  })

  it('throws ApiError with a default message when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const error = await apiFetch('/api/rooms').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).message).toBe('Không kết nối được máy chủ')
    expect((error as ApiError).status).toBe(0)
  })

  it('uses the default message when the error body is not JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('boom', { status: 500 })))

    const error = await apiFetch('/api/rooms').catch((e: unknown) => e)

    expect((error as ApiError).message).toBe('Không kết nối được máy chủ')
    expect((error as ApiError).status).toBe(500)
  })

  it('returns undefined for 204', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))

    expect(await apiFetch('/api/rooms/1', { method: 'DELETE' })).toBeUndefined()
  })

  it('returns parsed JSON and sends Content-Type only with a body', async () => {
    // mockImplementation: mỗi lần gọi trả một Response mới (body chỉ đọc được một lần)
    const fetchMock = vi.fn().mockImplementation(async () => jsonResponse({ id: 1 }, 200))
    vi.stubGlobal('fetch', fetchMock)

    const result = await apiFetch<{ id: number }>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ code: 'P101' }),
    })

    expect(result).toEqual({ id: 1 })
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')

    await apiFetch('/api/rooms')
    const getInit = fetchMock.mock.calls[1][1] as RequestInit | undefined
    expect(new Headers(getInit?.headers).has('Content-Type')).toBe(false)
  })
})
