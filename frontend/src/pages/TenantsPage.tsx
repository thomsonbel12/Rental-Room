import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { createTenant, deleteTenant, listTenants, updateTenant } from '../api/tenants'
import type { TenantResponse } from '../api/types'

function TenantsPage() {
  const [tenants, setTenants] = useState<TenantResponse[] | null>(null)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [idNumber, setIdNumber] = useState('')

  async function reload() {
    setTenants(await listTenants())
  }

  useEffect(() => {
    listTenants()
      .then(setTenants)
      .catch((e: Error) => setError(e.message))
  }, [])

  function resetForm() {
    setEditingId(null)
    setFullName('')
    setPhone('')
    setIdNumber('')
  }

  function startEdit(tenant: TenantResponse) {
    setEditingId(tenant.id)
    setFullName(tenant.fullName)
    setPhone(tenant.phone)
    setIdNumber(tenant.idNumber ?? '')
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const request = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      // Backend yêu cầu đúng 12 chữ số hoặc null, nên chuỗi rỗng phải gửi là null
      idNumber: idNumber.trim() === '' ? null : idNumber.trim(),
    }
    try {
      if (editingId === null) {
        await createTenant(request)
      } else {
        await updateTenant(editingId, request)
      }
      await reload()
      resetForm()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function handleDelete(tenant: TenantResponse) {
    if (!window.confirm(`Xoá người thuê ${tenant.fullName}?`)) return
    try {
      await deleteTenant(tenant.id)
      await reload()
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <section>
      <h1>Người thuê</h1>
      {error && <p role="alert">{error}</p>}

      <form onSubmit={handleSubmit}>
        <label>
          Họ tên
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </label>
        <label>
          Số điện thoại
          <input value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </label>
        <label>
          CCCD
          <input value={idNumber} onChange={(e) => setIdNumber(e.target.value)} />
        </label>
        <button type="submit">{editingId === null ? 'Thêm' : 'Lưu'}</button>
        {editingId !== null && (
          <button type="button" onClick={resetForm}>
            Huỷ
          </button>
        )}
      </form>

      {tenants === null ? (
        !error && <p>Đang tải...</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Họ tên</th>
              <th>Số điện thoại</th>
              <th>CCCD</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {tenants.map((tenant) => (
              <tr key={tenant.id}>
                <td>{tenant.fullName}</td>
                <td>{tenant.phone}</td>
                <td>{tenant.idNumber}</td>
                <td>
                  <button type="button" onClick={() => startEdit(tenant)}>
                    Sửa
                  </button>
                  <button type="button" onClick={() => handleDelete(tenant)}>
                    Xoá
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default TenantsPage
