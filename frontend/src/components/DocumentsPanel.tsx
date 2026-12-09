import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { FileText, Trash2, Upload } from 'lucide-react'
import { deleteDocument, documentContentUrl, listDocuments, uploadDocument, type DocumentOwner } from '../api/documents'
import type { DocumentKind, DocumentResponse } from '../api/types'
import {
  checkDocumentFile,
  checkMeterPhotoFile,
  DOCUMENT_ACCEPT,
  DOCUMENT_KIND_LABELS,
  documentFileType,
  formatFileSize,
  isImageDocument,
  METER_PHOTO_ACCEPT,
  meterPhotoFileType,
} from '../lib/documents'
import { formatDate } from '../lib/format'
import IconButton from './IconButton'

// Giấy tờ của một người thuê / hợp đồng (Đợt 14): ô một tệp (CCCD mặt trước / sau — tải lên lần nữa là thay)
// + danh sách các giấy tờ còn lại. Tự tải danh sách; lỗi (kiểm ở máy hoặc từ server) hiện trong khung này.
// Tệp chỉ mở qua API (/api/documents/{id}/content) ở tab mới.
// Đợt 16 dùng lại cho ảnh đồng hồ (MeterPhotos): photosOnly, readOnly, slotNames, onCountChange, không có danh sách.
export default function DocumentsPanel({
  owner,
  ownerId,
  slots = [],
  slotNames = {},
  listKinds = [],
  listTitle = '',
  photosOnly = false,
  readOnly = false,
  onCountChange,
}: {
  owner: DocumentOwner
  ownerId: number
  // Loại chỉ có một tệp (ID_FRONT, ID_BACK, METER_*)
  slots?: DocumentKind[]
  // Tên riêng cho ô: label = tên đọc / dùng trong nút ("ảnh đồng hồ điện phòng P06"), heading = chữ hiện trên ô ("Điện")
  slotNames?: Partial<Record<DocumentKind, { label: string; heading: string }>>
  // Loại hiện trong danh sách; loại đầu là mặc định khi tải lên, ≥ 2 loại thì có ô chọn "Loại giấy tờ". Rỗng = không có danh sách
  listKinds?: DocumentKind[]
  listTitle?: string
  // Chỉ ảnh JPG / PNG / WebP, input mở máy ảnh trên điện thoại (ảnh đồng hồ)
  photosOnly?: boolean
  // Chỉ xem (chỉ số đã lập hoá đơn): không tải lên / thay / xoá
  readOnly?: boolean
  // Số tệp sau mỗi lần tải danh sách (bảng chỉ số cập nhật số ảnh)
  onCountChange?: (count: number) => void
}) {
  const [documents, setDocuments] = useState<DocumentResponse[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // Thao tác đã xong nhưng tải lại danh sách lỗi → hiện nút "Tải lại danh sách"
  const [reloadFailed, setReloadFailed] = useState(false)
  const [listKind, setListKind] = useState<DocumentKind | undefined>(listKinds[0])
  // Giữ hàm mới nhất mà không làm useEffect tải lại khi trang truyền closure mới mỗi lần vẽ
  const countRef = useRef(onCountChange)
  useEffect(() => {
    countRef.current = onCountChange
  })

  const reload = useCallback(async () => {
    const loaded = await listDocuments(owner, ownerId)
    setDocuments(loaded)
    countRef.current?.(loaded.length)
  }, [owner, ownerId])

  useEffect(() => {
    let ignore = false
    listDocuments(owner, ownerId)
      .then((loaded) => {
        if (ignore) return
        setDocuments(loaded)
        countRef.current?.(loaded.length)
      })
      .catch((e: Error) => {
        if (!ignore) setError(e.message)
      })
    return () => {
      ignore = true
    }
  }, [owner, ownerId])

  // done: câu báo khi thao tác xong mà tải lại danh sách lỗi — để người dùng không tải lên / xoá lần nữa
  async function run(action: () => Promise<unknown>, done: string) {
    setError('')
    setReloadFailed(false)
    setBusy(true)
    try {
      try {
        await action()
      } catch (e) {
        setError((e as Error).message)
        return
      }
      try {
        await reload()
      } catch (e) {
        setError(`${done} nhưng không tải lại được danh sách: ${(e as Error).message}`)
        setReloadFailed(true)
      }
    } finally {
      setBusy(false)
    }
  }

  async function retryReload() {
    setBusy(true)
    try {
      await reload()
      setError('')
      setReloadFailed(false)
    } catch (e) {
      setError(`Không tải lại được danh sách: ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  function upload(kind: DocumentKind, file: File) {
    const problem = photosOnly ? checkMeterPhotoFile(file) : checkDocumentFile(file)
    if (problem) {
      setError(problem)
      setReloadFailed(false)
      return
    }
    // Trình duyệt không biết loại (file.type rỗng) → gửi kèm loại đoán theo đuôi, server khớp Content-Type với magic bytes
    const type = (photosOnly ? meterPhotoFileType(file) : documentFileType(file))!
    const typed = file.type === type ? file : new File([file], file.name, { type })
    void run(() => uploadDocument(owner, ownerId, kind, typed), 'Đã lưu')
  }

  function remove(document: DocumentResponse, label: string) {
    if (!window.confirm(`Xoá ${label}? Tệp sẽ bị xoá hẳn.`)) return
    void run(() => deleteDocument(document.id), 'Đã xoá')
  }

  const listed = (documents ?? []).filter((d) => listKinds.includes(d.kind))
  const lowerTitle = listTitle.toLowerCase()
  const accept = photosOnly ? METER_PHOTO_ACCEPT : DOCUMENT_ACCEPT
  const capture = photosOnly ? 'environment' : undefined
  const nameOf = (kind: DocumentKind) =>
    slotNames[kind] ?? { label: DOCUMENT_KIND_LABELS[kind], heading: DOCUMENT_KIND_LABELS[kind] }

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <div role="alert" className="alert-error mb-0 flex flex-wrap items-center gap-2">
          <span>{error}</span>
          {reloadFailed && (
            <button type="button" className="btn btn-secondary" onClick={() => void retryReload()} disabled={busy}>
              Tải lại danh sách
            </button>
          )}
        </div>
      )}
      <p role="status" className="sr-only">
        {busy ? (photosOnly ? 'Đang xử lý ảnh…' : 'Đang xử lý giấy tờ…') : ''}
      </p>
      {documents === null && !error && <p className="mb-0">{photosOnly ? 'Đang tải ảnh...' : 'Đang tải giấy tờ...'}</p>}

      {documents !== null && slots.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {slots.map((kind) => (
            <DocumentSlot
              key={kind}
              label={nameOf(kind).label}
              heading={nameOf(kind).heading}
              document={documents.find((d) => d.kind === kind)}
              busy={busy}
              readOnly={readOnly}
              accept={accept}
              capture={capture}
              onFile={(file) => upload(kind, file)}
              onDelete={(d) => remove(d, nameOf(kind).label)}
            />
          ))}
        </div>
      )}

      {documents !== null && listKind && (
        <div>
          <h4 id={`documents-${owner}-${ownerId}`} className="mb-1.5 text-[0.8125rem] font-semibold text-ink-muted">
            {listTitle} ({listed.length})
          </h4>
          {listed.length === 0 ? (
            <p className="mb-2 text-ink-muted">Chưa có giấy tờ nào.</p>
          ) : (
            <ul className="profile-list mb-2" aria-label={listTitle}>
              {listed.map((d) => (
                <li key={d.id}>
                  <span className="flex min-w-0 flex-col">
                    <a
                      className="link-button min-w-0 wrap-anywhere text-left"
                      href={documentContentUrl(d.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {d.originalName}
                    </a>
                    <span className="text-[0.8125rem] text-ink-muted">
                      {listKinds.length > 1 && `${DOCUMENT_KIND_LABELS[d.kind]} · `}
                      {formatFileSize(d.sizeBytes)} · {formatDate(d.uploadedAt.slice(0, 10))}
                    </span>
                  </span>
                  {!readOnly && (
                    <IconButton label={`Xoá ${d.originalName}`} danger disabled={busy} onClick={() => remove(d, d.originalName)}>
                      <Trash2 size={18} aria-hidden="true" />
                    </IconButton>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!readOnly && (
            <div className="flex flex-wrap items-end gap-2">
              {listKinds.length > 1 && (
                <label className="field mb-0">
                  Loại giấy tờ
                  <select value={listKind} onChange={(e) => setListKind(e.target.value as DocumentKind)} disabled={busy}>
                    {listKinds.map((kind) => (
                      <option key={kind} value={kind}>
                        {DOCUMENT_KIND_LABELS[kind]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <UploadButton
                text="Tải lên"
                label={`Tải lên ${lowerTitle}`}
                inputLabel={`Chọn tệp ${lowerTitle}`}
                disabled={busy}
                accept={accept}
                onFile={(file) => upload(listKind, file)}
              />
            </div>
          )}
        </div>
      )}
      {!readOnly && (
        <p className="mb-0 text-[0.8125rem] text-ink-muted">
          {photosOnly
            ? 'Ảnh JPG, PNG hoặc WebP, tối đa 5 MB. Trên điện thoại nút tải lên mở máy ảnh.'
            : 'Ảnh JPG, PNG, WebP hoặc PDF, tối đa 5 MB mỗi tệp.'}
        </p>
      )}
    </div>
  )
}

// Chữ hoa đầu câu cho alt của ảnh: "ảnh đồng hồ điện…" → "Ảnh đồng hồ điện…"
function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// Ô một tệp: ảnh thu nhỏ (hoặc biểu tượng PDF) bấm để mở ở tab mới, nút Tải lên / Thay / Xoá (readOnly: chỉ xem)
function DocumentSlot({
  label,
  heading = label,
  document,
  busy,
  readOnly,
  accept,
  capture,
  onFile,
  onDelete,
}: {
  label: string
  heading?: string
  document: DocumentResponse | undefined
  busy: boolean
  readOnly: boolean
  accept: string
  capture?: 'environment'
  onFile: (file: File) => void
  onDelete: (document: DocumentResponse) => void
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-control border border-line p-2">
      <span className="text-[0.8125rem] font-semibold">{heading}</span>
      {document ? (
        <a
          href={documentContentUrl(document.id)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Mở ${label}`}
          className="flex h-24 items-center justify-center overflow-hidden rounded-control bg-glass-strong"
        >
          {isImageDocument(document.contentType) ? (
            <img
              src={documentContentUrl(document.id)}
              alt={capitalize(label)}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex flex-col items-center gap-1 text-[0.8125rem] text-ink-muted">
              <FileText size={28} aria-hidden="true" />
              PDF
            </span>
          )}
        </a>
      ) : (
        <span className="flex h-24 items-center justify-center rounded-control border border-dashed border-line text-[0.8125rem] text-ink-muted">
          {readOnly ? 'Chưa có ảnh' : 'Chưa có'}
        </span>
      )}
      {!readOnly && (
        <div className="flex items-center gap-1.5">
          <UploadButton
            text={document ? 'Thay' : 'Tải lên'}
            label={`${document ? 'Thay' : 'Tải lên'} ${label}`}
            inputLabel={`Chọn tệp ${label}`}
            disabled={busy}
            accept={accept}
            capture={capture}
            onFile={onFile}
          />
          {document && (
            <IconButton label={`Xoá ${label}`} danger disabled={busy} onClick={() => onDelete(document)}>
              <Trash2 size={18} aria-hidden="true" />
            </IconButton>
          )}
        </div>
      )}
    </div>
  )
}

// Nút mở hộp chọn tệp. Ô <input type="file"> thật vẫn có nhãn (trình đọc màn hình, test) nhưng ẩn khỏi Tab —
// người dùng bấm nút. Chọn xong thì xoá giá trị ô để chọn lại đúng tệp đó vẫn chạy onChange.
function UploadButton({
  text,
  label,
  inputLabel,
  disabled,
  accept,
  capture,
  onFile,
}: {
  text: string
  label: string
  inputLabel: string
  disabled: boolean
  accept: string
  // 'environment': điện thoại mở thẳng máy ảnh sau (ảnh đồng hồ)
  capture?: 'environment'
  onFile: (file: File) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) onFile(file)
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-secondary flex-1"
        aria-label={label}
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        <Upload size={16} aria-hidden="true" />
        {text}
      </button>
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-label={inputLabel}
        accept={accept}
        capture={capture}
        disabled={disabled}
        onChange={handleChange}
      />
    </>
  )
}
