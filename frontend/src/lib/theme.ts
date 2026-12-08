// Giao diện sáng / tối. Lựa chọn của người dùng được nhớ trong localStorage;
// lần đầu (chưa chọn) thì theo cài đặt của máy.
// index.html có một đoạn script làm đúng việc của getInitialTheme trước khi React chạy,
// để trang không nháy trắng — đổi key ở đây thì đổi cả ở đó.

export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'rental-room-theme'

function readStoredTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null // trình duyệt chặn localStorage (chế độ riêng tư, tắt cookie…)
  }
}

export function getInitialTheme(): Theme {
  const stored = readStoredTheme()
  if (stored) return stored
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // không lưu được thì thôi: theme vẫn áp dụng cho lần mở này
  }
}
