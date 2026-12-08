// So khớp chữ tiếng Việt không phân biệt dấu / hoa thường (dùng cho ô lọc và tìm kiếm chung).

// 'NGUYỄN VĂN ĐỨC' -> 'nguyen van duc': tách dấu (NFD), bỏ dấu, đ -> d, chữ thường
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

// Chỉ giữ chữ và số: '59X1-111.11' -> '59x111111', '0901 234 567' -> '0901234567'
function compact(text: string): string {
  return normalizeText(text).replace(/[^a-z0-9]/g, '')
}

// text có chứa query không (bỏ dấu). query có chữ số (biển số, số điện thoại) thì gõ thiếu gạch, chấm, cách vẫn khớp;
// query chỉ có chữ thì không (để 'na' không khớp 'Nguyễn Văn An' qua 'nguyenvanan'). query rỗng khớp mọi thứ.
export function matchesQuery(text: string, query: string): boolean {
  const q = normalizeText(query.trim())
  if (q === '') return true
  if (normalizeText(text).includes(q)) return true
  if (!/[0-9]/.test(q)) return false
  return compact(text).includes(compact(query))
}

// Ít nhất một trong các chữ khớp query
export function matchesAny(texts: (string | null)[], query: string): boolean {
  return texts.some((text) => text !== null && matchesQuery(text, query))
}
