// Câu báo khi đã lưu (thêm / tạo) được nhưng tải lại danh sách thì lỗi: để người dùng không bấm lưu lần nữa (tạo trùng)
export function savedButReloadFailed(error: unknown): string {
  return `Đã lưu, nhưng không tải lại được danh sách: ${(error as Error).message}`
}
