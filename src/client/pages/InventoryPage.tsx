import { useCallback, useEffect, useMemo, useState } from 'react'

import { apiJson } from '../lib/api'

type Product = { id: number; productCode: string; productName: string }

type LotOpt = { id: number; lotNo: string; productId: number }

type InvStatus = 'AVAILABLE' | 'HOLD' | 'DEFECT'

type Row = {
  id: number
  productId: number
  lotId: number | null
  locationId: number | null
  qty: number
  reservedQty: number
  status: InvStatus
  updatedAt: string
  product: { productCode: string; productName: string }
  lot: { lotNo: string; id: number } | null
}

type FormState = {
  productId: string
  lotId: string
  qty: string
  reservedQty: string
  status: InvStatus
}

const statuses: InvStatus[] = ['AVAILABLE', 'HOLD', 'DEFECT']

const empty = (): FormState => ({
  productId: '',
  lotId: '',
  qty: '0',
  reservedQty: '0',
  status: 'AVAILABLE',
})

export function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [lots, setLots] = useState<LotOpt[]>([])
  const [items, setItems] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(empty())
  const [editingId, setEditingId] = useState<number | null>(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  const closePanel = useCallback(() => {
    setPanelOpen(false)
    setEditingId(null)
    setForm(empty())
  }, [])

  useEffect(() => {
    if (!panelOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePanel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panelOpen, closePanel])

  const loadProducts = useCallback(async () => {
    const p = await apiJson<{ items: Product[] }>('/api/products')
    setProducts(p.items)
  }, [])

  const loadLots = useCallback(async (productId: string) => {
    if (productId === '') {
      setLots([])
      return
    }
    const data = await apiJson<{ items: LotOpt[] }>(`/api/lots?productId=${encodeURIComponent(productId)}`)
    setLots(data.items.map((r) => ({ id: r.id, lotNo: r.lotNo, productId: r.productId })))
  }, [])

  const loadRows = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiJson<{ ok: boolean; items: Row[] }>('/api/inventory')
      setItems(data.items)
      setErr(null)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'unknown error')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadProducts().catch((e) => setErr(e instanceof Error ? e.message : 'unknown error'))
  }, [loadProducts])

  useEffect(() => {
    void loadRows()
  }, [loadRows])

  useEffect(() => {
    void loadLots(form.productId)
  }, [form.productId, loadLots])

  const save = async () => {
    const pid = Number(form.productId)
    const qty = Number(form.qty)
    const resv = Number(form.reservedQty)
    if (!Number.isInteger(pid) || pid < 1) {
      setErr('품목을 선택하세요.')
      return
    }
    if (!Number.isFinite(qty) || qty < 0 || !Number.isFinite(resv) || resv < 0) {
      setErr('수량·예약수량은 0 이상 숫자여야 합니다.')
      return
    }
    const lid = form.lotId.trim() === '' ? null : Number(form.lotId)
    if (form.lotId.trim() !== '' && (!Number.isInteger(lid) || (lid as number) < 1)) {
      setErr('LOT 선택이 올바르지 않습니다.')
      return
    }

    setSaving(true)
    setErr(null)
    try {
      if (editingId == null) {
        await apiJson('/api/inventory', {
          method: 'POST',
          body: JSON.stringify({
            productId: pid,
            lotId: lid,
            qty,
            reservedQty: resv,
            status: form.status,
          }),
        })
      } else {
        await apiJson(`/api/inventory/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            productId: pid,
            lotId: lid,
            qty,
            reservedQty: resv,
            status: form.status,
          }),
        })
      }
      await loadRows()
      closePanel()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'unknown error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: number) => {
    if (!confirm('재고 행을 삭제할까요?')) return
    try {
      await apiJson(`/api/inventory/${id}`, { method: 'DELETE' })
      await loadRows()
      if (editingId === id) closePanel()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'unknown error')
    }
  }

  const openNew = () => {
    setEditingId(null)
    setForm(empty())
    setPanelOpen(true)
  }

  const openEdit = (row: Row) => {
    setEditingId(row.id)
    setForm({
      productId: String(row.productId),
      lotId: row.lotId != null ? String(row.lotId) : '',
      qty: String(row.qty),
      reservedQty: String(row.reservedQty),
      status: row.status,
    })
    setPanelOpen(true)
  }

  const modalTitle = editingId == null ? '신규 등록' : '수정'
  const groupedItems = useMemo(() => {
    const m = new Map<number, { product: Row['product']; qty: number; reservedQty: number; statuses: Set<InvStatus>; updatedAt: string }>()
    for (const row of items) {
      const prev = m.get(row.productId)
      if (!prev) {
        m.set(row.productId, {
          product: row.product,
          qty: row.qty,
          reservedQty: row.reservedQty,
          statuses: new Set([row.status]),
          updatedAt: row.updatedAt,
        })
      } else {
        prev.qty += row.qty
        prev.reservedQty += row.reservedQty
        prev.statuses.add(row.status)
        if (new Date(row.updatedAt).getTime() > new Date(prev.updatedAt).getTime()) prev.updatedAt = row.updatedAt
      }
    }
    return Array.from(m.values()).map((x) => ({
      ...x,
      availableQty: x.qty - x.reservedQty,
      statusText: x.statuses.size === 1 ? Array.from(x.statuses)[0] : 'MIXED',
    }))
  }, [items])

  return (
    <div className="mesPage">
      <header className="mesPageHead">
        <h1 className="mesPageTitle">재고</h1>
        <p className="mesPageDesc">LOT 단위 재고를 등록·수정합니다. (수동 입고/조정용)</p>
      </header>

      <div className="mesToolbar">
        <button type="button" className="mesBtnPrimary" onClick={openNew}>
          새 재고
        </button>
        <button type="button" className="mesBtnSecondary" onClick={() => void loadRows()}>
          새로고침
        </button>
      </div>
      {err ? <div className="error mesBanner">{err}</div> : null}

      <div className="mesTableWrap mesTableScroll" style={{ marginTop: 16 }}>
        <table className="mesTable">
          <thead>
            <tr>
              <th>품목</th>
              <th>재고합계</th>
              <th>예약</th>
              <th>가용</th>
              <th>상태</th>
              <th>최종갱신</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="muted">
                  로딩 중…
                </td>
              </tr>
            ) : groupedItems.length === 0 ? (
              <tr>
                <td colSpan={6} className="muted">
                  데이터 없음
                </td>
              </tr>
            ) : (
              groupedItems.map((row) => (
                <tr key={row.product.id}>
                  <td>
                    <span className="mono">{row.product.productCode}</span>
                    <div className="muted small">{row.product.productName}</div>
                  </td>
                  <td>{row.qty}</td>
                  <td>{row.reservedQty}</td>
                  <td>{row.availableQty}</td>
                  <td>{row.statusText}</td>
                  <td className="small muted">{new Date(row.updatedAt).toLocaleString('ko-KR')}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {panelOpen ? (
        <div className="mesModalRoot" role="presentation">
          <button type="button" className="mesModalBackdrop" aria-label="닫기" onClick={closePanel} />
          <div className="mesModalDialog mesModalDialogWide" role="dialog" aria-modal="true" aria-labelledby="mes-inv-modal-title">
            <div className="mesModalHead">
              <div>
                <h2 className="mesModalTitle" id="mes-inv-modal-title">
                  {modalTitle}
                </h2>
                {editingId != null ? <div className="mesModalMeta muted">ID {editingId}</div> : null}
              </div>
            </div>
            <div className="mesModalBody">
              <div className="mesFieldRow">
                <label className="mesLabel">
                  품목
                  <select
                    className="mesInput"
                    value={form.productId}
                    onChange={(ev) => setForm((f) => ({ ...f, productId: ev.target.value, lotId: '' }))}
                  >
                    <option value="">선택</option>
                    {products.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.productCode} — {p.productName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="mesLabel">
                  LOT (선택)
                  <select
                    className="mesInput"
                    value={form.lotId}
                    onChange={(ev) => setForm((f) => ({ ...f, lotId: ev.target.value }))}
                    disabled={form.productId === ''}
                  >
                    <option value="">없음</option>
                    {lots.map((l) => (
                      <option key={l.id} value={String(l.id)}>
                        {l.lotNo}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="mesFieldRow mesFieldRow3">
                <label className="mesLabel">
                  수량
                  <input className="mesInput" value={form.qty} onChange={(ev) => setForm((f) => ({ ...f, qty: ev.target.value }))} />
                </label>
                <label className="mesLabel">
                  예약
                  <input
                    className="mesInput"
                    value={form.reservedQty}
                    onChange={(ev) => setForm((f) => ({ ...f, reservedQty: ev.target.value }))}
                  />
                </label>
                <label className="mesLabel">
                  상태
                  <select
                    className="mesInput"
                    value={form.status}
                    onChange={(ev) => setForm((f) => ({ ...f, status: ev.target.value as InvStatus }))}
                  >
                    {statuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            <div className="mesModalFoot">
              <button type="button" className="mesBtnSecondary" disabled={saving} onClick={closePanel}>
                취소
              </button>
              <button type="button" className="mesBtnPrimary" disabled={saving} onClick={() => void save()}>
                {saving ? '저장 중…' : '저장'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
