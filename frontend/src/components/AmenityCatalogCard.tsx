import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { createAmenity, deleteAmenity, listAmenities, renameAmenity } from '../api/amenities'
import type { AmenityResponse } from '../api/types'
import { clickableRow } from '../lib/rowClick'
import EditDrawer from './EditDrawer'
import IconButton from './IconButton'

// Danh mục nội thất dùng chung (Cài đặt). Mỗi phòng chọn từ danh mục này ở trang Chi tiết phòng.
function AmenityCatalogCard() {
  const [amenities, setAmenities] = useState<AmenityResponse[] | null>(null)
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false
    listAmenities()
      .then((list) => {
        if (!ignore) setAmenities(list)
      })
      .catch((e: Error) => {
        if (!ignore) setError(e.message)
      })
    return () => {
      ignore = true
    }
  }, [])

  // Chạy một thao tác, hiện lỗi (tiếng Việt từ API) nếu có
  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    void run(async () => {
      const created = await createAmenity({ name: newName.trim() })
      setAmenities((current) => [...(current ?? []), created])
      setNewName('')
    })
  }

  // Lỗi API do EditDrawer bắt và hiện trong khung
  async function saveRename(current: { id: number; name: string }) {
    const renamed = await renameAmenity(current.id, { name: current.name.trim() })
    setAmenities((list) => list?.map((a) => (a.id === current.id ? renamed : a)) ?? null)
    setError('')
    // chỉ đóng nếu khung vẫn đang mở đúng món này
    setEditing((open) => (open?.id === current.id ? null : open))
  }

  function handleDelete(amenity: AmenityResponse) {
    if (!window.confirm(`Xoá "${amenity.name}" khỏi danh mục nội thất?`)) return
    void run(async () => {
      await deleteAmenity(amenity.id)
      setAmenities((current) => current?.filter((a) => a.id !== amenity.id) ?? null)
    })
  }

  return (
    <div className="card">
      <h2>Danh mục nội thất</h2>
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
      {amenities === null ? (
        !error && <p>Đang tải...</p>
      ) : amenities.length === 0 ? (
        <p className="empty-state">Chưa có nội thất nào. Thêm món đầu tiên (vd Máy lạnh) ở ô bên dưới.</p>
      ) : (
        <ul className="amenity-list" aria-label="Danh mục nội thất">
          {amenities.map((amenity) => {
            return (
              // Bấm cả hàng (hoặc Enter / Space) để mở khung sửa tên
              <li
                key={amenity.id}
                {...clickableRow<HTMLLIElement>(
                  () => setEditing({ id: amenity.id, name: amenity.name }),
                  `Sửa ${amenity.name}`,
                  'amenity-row',
                )}
              >
                <span>{amenity.name}</span>
                <IconButton label={`Xoá ${amenity.name}`} danger disabled={busy} onClick={() => handleDelete(amenity)}>
                  <Trash2 size={18} aria-hidden="true" />
                </IconButton>
              </li>
            )
          })}
        </ul>
      )}
      <form className="amenity-row" onSubmit={handleAdd}>
        <label className="field mb-0">
          Nội thất mới
          <input
            type="text"
            value={newName}
            maxLength={50}
            required
            onChange={(e) => setNewName(e.target.value)}
          />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy || newName.trim() === ''}>
          Thêm vào danh mục
        </button>
      </form>

      {editing && (
        <EditDrawer
          title={`Sửa nội thất ${amenities?.find((a) => a.id === editing.id)?.name ?? editing.name}`}
          onClose={() => setEditing(null)}
          onSave={() => saveRename(editing)}
          saveDisabled={editing.name.trim() === ''}
        >
          <label className="field">
            Tên nội thất
            <input
              type="text"
              value={editing.name}
              maxLength={50}
              required
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
          </label>
        </EditDrawer>
      )}
    </div>
  )
}

export default AmenityCatalogCard
