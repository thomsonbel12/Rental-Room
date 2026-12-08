import { describe, expect, it } from 'vitest'
import { matchesQuery, normalizeText } from './search'

describe('normalizeText', () => {
  it('strips Vietnamese marks, turns đ into d and lowercases', () => {
    expect(normalizeText('NGUYỄN VĂN ĐỨC')).toBe('nguyen van duc')
    expect(normalizeText('Phường Đa Kao')).toBe('phuong da kao')
  })
})

describe('matchesQuery', () => {
  it('matches without accents in either the text or the query', () => {
    expect(matchesQuery('TRẦN THỊ HOA', 'tran thi')).toBe(true)
    expect(matchesQuery('TRAN THI HOA', 'trần')).toBe(true)
    expect(matchesQuery('ĐỖ DUNG', 'do d')).toBe(true)
    expect(matchesQuery('LÊ AN', 'binh')).toBe(false)
  })

  it('matches plates and phones ignoring dashes, dots and spaces', () => {
    expect(matchesQuery('59X1-111.11', '59x111')).toBe(true)
    expect(matchesQuery('0901 234 567', '0901234')).toBe(true)
    expect(matchesQuery('59X1-111.11', '59x2')).toBe(false)
  })

  it('only ignores spaces and punctuation when the query has a digit', () => {
    // 'na' không được khớp 'Nguyễn Văn An' qua chữ dính liền 'nguyenvanan'
    expect(matchesQuery('NGUYỄN VĂN AN', 'na')).toBe(false)
    expect(matchesQuery('NGUYỄN VĂN AN', 'van an')).toBe(true)
    expect(matchesQuery('59X1-111.11', '59 x1')).toBe(true)
  })

  it('treats a blank query as matching everything', () => {
    expect(matchesQuery('P101', '   ')).toBe(true)
  })
})
