const DEFAULT_ERROR_MESSAGE = 'Không kết nối được máy chủ'

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

// Gọi API backend. Lỗi luôn là ApiError với message tiếng Việt để hiển thị thẳng cho người dùng.
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  // FormData (tải tệp lên): để trình duyệt tự đặt multipart/form-data kèm boundary
  if (init.body !== undefined && init.body !== null && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  // Mọi lệnh ghi đều mang header riêng của app: backend dùng nó chặn CSRF ở các endpoint giấy tờ
  // (form / ảnh của trang web khác không tự thêm được header này)
  if ((init.method ?? 'GET').toUpperCase() !== 'GET') {
    headers.set('X-Requested-With', 'rental-room')
  }

  let response: Response
  try {
    response = await fetch(path, { ...init, headers })
  } catch {
    throw new ApiError(DEFAULT_ERROR_MESSAGE, 0)
  }

  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response), response.status)
  }
  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json()
    if (typeof body?.message === 'string' && body.message !== '') {
      return body.message
    }
  } catch {
    // body không phải JSON: dùng thông báo mặc định
  }
  return DEFAULT_ERROR_MESSAGE
}
