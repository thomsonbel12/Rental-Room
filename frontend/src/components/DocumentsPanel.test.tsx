import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { DocumentResponse } from '../api/types'
import { jsonResponse, mockApi } from '../pages/testUtils'
import DocumentsPanel from './DocumentsPanel'

function doc(id: number, over: Partial<DocumentResponse> = {}): DocumentResponse {
  return {
    id,
    kind: 'OTHER',
    originalName: `giay-${id}.pdf`,
    contentType: 'application/pdf',
    sizeBytes: 2048,
    uploadedAt: '2026-12-09T10:00:00',
    ...over,
  }
}

const front = doc(1, { kind: 'ID_FRONT', originalName: 'truoc.jpg', contentType: 'image/jpeg' })
const other = doc(3, { originalName: 'tam-tru.pdf' })

function renderTenantPanel() {
  return render(
    <DocumentsPanel owner="tenants" ownerId={7} slots={['ID_FRONT', 'ID_BACK']} listKinds={['OTHER']} listTitle="Giấy tờ khác" />,
  )
}

function pngFile(name = 'cccd.png', size = 100) {
  return new File([new Uint8Array(size)], name, { type: 'image/png' })
}

describe('DocumentsPanel', () => {
  it('shows the ID card slots with a thumbnail and the other documents', async () => {
    mockApi({ 'GET /api/tenants/7/documents': () => jsonResponse([front, other]) })
    renderTenantPanel()

    const image = await screen.findByRole('img', { name: 'CCCD mặt trước' })
    expect(image).toHaveAttribute('src', '/api/documents/1/content')
    const link = screen.getByRole('link', { name: 'Mở CCCD mặt trước' })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getByRole('button', { name: 'Thay CCCD mặt trước' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Xoá CCCD mặt trước' })).toBeInTheDocument()

    // mặt sau chưa có
    expect(screen.getByRole('button', { name: 'Tải lên CCCD mặt sau' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Xoá CCCD mặt sau' })).not.toBeInTheDocument()

    const list = screen.getByRole('list', { name: 'Giấy tờ khác' })
    expect(within(list).getByRole('link', { name: 'tam-tru.pdf' })).toHaveAttribute('href', '/api/documents/3/content')
    expect(within(list).getByText(/2 KB · 09\/12\/2026/)).toBeInTheDocument()
  })

  it('uploads a file as multipart and refreshes the list', async () => {
    let documents: DocumentResponse[] = []
    const fetchMock = mockApi({
      'GET /api/tenants/7/documents': () => jsonResponse(documents),
      'POST /api/tenants/7/documents': () => {
        documents = [doc(5, { kind: 'ID_BACK', originalName: 'cccd.png', contentType: 'image/png' })]
        return jsonResponse(documents[0], 201)
      },
    })
    renderTenantPanel()
    await screen.findByRole('button', { name: 'Tải lên CCCD mặt sau' })

    await userEvent.upload(screen.getByLabelText('Chọn tệp CCCD mặt sau'), pngFile())

    expect(await screen.findByRole('img', { name: 'CCCD mặt sau' })).toBeInTheDocument()
    const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    const body = call[1]!.body as FormData
    expect(body.get('kind')).toBe('ID_BACK')
    expect((body.get('file') as File).name).toBe('cccd.png')
    expect(new Headers(call[1]!.headers).has('Content-Type')).toBe(false)
  })

  it('rejects a wrong type or an oversize file before sending', async () => {
    const fetchMock = mockApi({ 'GET /api/tenants/7/documents': () => jsonResponse([]) })
    renderTenantPanel()
    await screen.findByRole('button', { name: 'Tải lên CCCD mặt trước' })
    // người dùng chọn "Tất cả tệp" trong hộp chọn tệp: `accept` không chặn được
    const user = userEvent.setup({ applyAccept: false })

    await user.upload(
      screen.getByLabelText('Chọn tệp CCCD mặt trước'),
      new File(['MZ'], 'virus.exe', { type: 'application/x-msdownload' }),
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF')

    await user.upload(screen.getByLabelText('Chọn tệp giấy tờ khác'), pngFile('big.png', 5 * 1024 * 1024 + 1))
    expect(screen.getByRole('alert')).toHaveTextContent('Tệp quá lớn (tối đa 5 MB)')

    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0)
  })

  it('sends a file without browser type with the type of its extension, and explains HEIC', async () => {
    const fetchMock = mockApi({
      'GET /api/tenants/7/documents': () => jsonResponse([]),
      'POST /api/tenants/7/documents': () => jsonResponse(doc(5), 201),
    })
    renderTenantPanel()
    await screen.findByRole('button', { name: 'Tải lên giấy tờ khác' })
    const user = userEvent.setup({ applyAccept: false })

    await user.upload(screen.getByLabelText('Chọn tệp giấy tờ khác'), new File(['x'], 'IMG_1.HEIC'))
    expect(screen.getByRole('alert')).toHaveTextContent('Ảnh HEIC chưa hỗ trợ — hãy chụp/xuất ra JPG')

    await user.upload(screen.getByLabelText('Chọn tệp giấy tờ khác'), new File(['x'], 'CCCD.JPG'))
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(true))
    const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    const sent = (call[1]!.body as FormData).get('file') as File
    expect(sent.type).toBe('image/jpeg')
    expect(sent.name).toBe('CCCD.JPG')
  })

  it('says the upload was saved when only the reload fails, and offers a retry', async () => {
    let failReload = false
    let documents: DocumentResponse[] = []
    mockApi({
      'GET /api/tenants/7/documents': () =>
        failReload ? jsonResponse({ message: 'Mất kết nối' }, 500) : jsonResponse(documents),
      'POST /api/tenants/7/documents': () => {
        documents = [other]
        failReload = true
        return jsonResponse(other, 201)
      },
    })
    renderTenantPanel()
    await screen.findByRole('button', { name: 'Tải lên giấy tờ khác' })

    await userEvent.upload(screen.getByLabelText('Chọn tệp giấy tờ khác'), pngFile())

    expect(await screen.findByRole('alert')).toHaveTextContent('Đã lưu nhưng không tải lại được danh sách: Mất kết nối')
    failReload = false
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại danh sách' }))
    expect(await screen.findByRole('link', { name: 'tam-tru.pdf' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the server error inside the panel', async () => {
    mockApi({
      'GET /api/tenants/7/documents': () => jsonResponse([]),
      'POST /api/tenants/7/documents': () => jsonResponse({ message: 'Mỗi hồ sơ lưu tối đa 10 giấy tờ' }, 400),
    })
    renderTenantPanel()
    await screen.findByRole('button', { name: 'Tải lên giấy tờ khác' })

    await userEvent.upload(screen.getByLabelText('Chọn tệp giấy tờ khác'), pngFile())

    expect(await screen.findByRole('alert')).toHaveTextContent('Mỗi hồ sơ lưu tối đa 10 giấy tờ')
    expect(screen.getByRole('button', { name: 'Tải lên giấy tờ khác' })).toBeEnabled()
  })

  it('deletes only after confirmation', async () => {
    let documents = [front, other]
    const fetchMock = mockApi({
      'GET /api/tenants/7/documents': () => jsonResponse(documents),
      'DELETE /api/documents/3': () => {
        documents = [front]
        return new Response(null, { status: 204 })
      },
    })
    renderTenantPanel()
    const remove = await screen.findByRole('button', { name: 'Xoá tam-tru.pdf' })

    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await userEvent.click(remove)
    expect(confirm).toHaveBeenCalledWith('Xoá tam-tru.pdf? Tệp sẽ bị xoá hẳn.')
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)

    confirm.mockReturnValue(true)
    await userEvent.click(remove)
    await waitFor(() => expect(screen.queryByText('tam-tru.pdf')).not.toBeInTheDocument())
    expect(screen.getByText('Chưa có giấy tờ nào.')).toBeInTheDocument()
  })

  it('shows the loading error', async () => {
    mockApi({ 'GET /api/contracts/4/documents': () => jsonResponse({ message: 'Không tìm thấy hợp đồng' }, 404) })
    render(<DocumentsPanel owner="contracts" ownerId={4} listKinds={['CONTRACT_SCAN']} listTitle="Hợp đồng giấy" />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Không tìm thấy hợp đồng')
  })

  it('lets a contract choose the kind of the uploaded file', async () => {
    const fetchMock = mockApi({
      'GET /api/contracts/4/documents': () => jsonResponse([doc(8, { kind: 'CONTRACT_SCAN', originalName: 'hd.pdf' })]),
      'POST /api/contracts/4/documents': () => jsonResponse(doc(9), 201),
    })
    render(
      <DocumentsPanel owner="contracts" ownerId={4} listKinds={['CONTRACT_SCAN', 'OTHER']} listTitle="Hợp đồng giấy" />,
    )

    const kind = await screen.findByLabelText('Loại giấy tờ')
    expect(kind).toHaveValue('CONTRACT_SCAN')
    expect(screen.getByText(/Hợp đồng giấy · 2 KB/)).toBeInTheDocument()
    await userEvent.selectOptions(kind, 'OTHER')
    await userEvent.upload(screen.getByLabelText('Chọn tệp hợp đồng giấy'), pngFile())

    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(true))
    const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect((call[1]!.body as FormData).get('kind')).toBe('OTHER')
  })
})
