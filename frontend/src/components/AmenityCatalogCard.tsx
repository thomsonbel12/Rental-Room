import { useEffect, useState } from 'react'
import { createAmenity, deleteAmenity, listAmenities, renameAmenity } from '../api/amenities'
import type { AmenityResponse } from '../api/types'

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

  function handleRename(e: React.FormEvent) {
    e.preventDefault()
    if (!editing) return
    const { id, name } = editing
    void run(async () => {
      const renamed = await renameAmenity(id, { name: name.trim() })
      setAmenities((current) => current?.map((a) => (a.id === id ? renamed : a)) ?? null)
      setEditing(null)
    })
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
          {amenities.map((amenity) =>
            editing?.id === amenity.id ? (
              <li key={amenity.id}>
                <form className="amenity-row" onSubmit={handleRename}>
                  <label className="field mb-0">
                    Tên nội thất
                    <input
                      type="text"
                      value={editing.name}
                      maxLength={50}
                      required
                      autoFocus
                      onChange={(e) => setEditing({ id: amenity.id, name: e.target.value })}
                      onKeyDown={(e) => e.key === 'Escape' && setEditing(null)}
                    />
                  </label>
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    Lưu
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
                    Huỷ
                  </button>
                </form>
              </li>
            ) : (
              <li key={amenity.id} className="amenity-row">
                <span>{amenity.name}</span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  aria-label={`Sửa ${amenity.name}`}
                  disabled={busy}
                  onClick={() => setEditing({ id: amenity.id, name: amenity.name })}
                >
                  Sửa
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  aria-label={`Xoá ${amenity.name}`}
                  disabled={busy}
                  onClick={() => handleDelete(amenity)}
                >
                  Xoá
                </button>
              </li>
            ),
          )}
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
    </div>
  )
}

export default AmenityCatalogCard
