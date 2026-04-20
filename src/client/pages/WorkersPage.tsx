import { useCallback, useEffect, useState } from 'react'
import { apiJson } from '../lib/api'

type Row = {
  id: number
  workerCode: string
  workerName: string
  team: string | null
  position: string | null
  skillLevel: string | null
  phone: string | null
  hireDate: string | null
  status: string
  createdAt: string
}

type FormState = {
  workerCode: string
  workerName: string
  team: string
  position: string
  skillLevel: string
  phone: string
  hireDate: string
  status: string
}

const empty = (): FormState => ({
  workerCode: '',
  workerName: '',
  team: '',
  position: '',
  skillLevel: '',
  phone: '',
  hireDate: '',
  status: 'ACTIVE',
})

export function WorkersPage() {
  const [items, setItems] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(empty())
  const [editingId, setEditingId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiJson<{ ok: boolean; items: Row[] }>('/api/workers')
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
    void load()
  }, [load])

  const save = async () => {
    setSaving(true)
    setErr(null)
    try {
      const body = {
        workerCode: form.workerCode.trim(),
        workerName: form.workerName.trim(),
        team: form.team.trim() === '' ? null : form.team.trim(),
        position: form.position.trim() === '' ? null : form.position.trim(),
        skillLevel: form.skillLevel.trim() === '' ? null : form.skillLevel.trim(),
        phone: form.phone.trim() === '' ? null : form.phone.trim(),
        hireDate: form.hireDate.trim() === '' ? null : form.hireDate.trim(),
        status: form.status.trim() || 'ACTIVE',
      }
      if (editingId == null) {
        await apiJson('/api/workers', { method: 'POST', body: JSON.stringify(body) })
      } else {
        await apiJson(`/api/workers/${editingId}`, { method: 'PATCH', body: JSON.stringify(body) })
      }
      await load()
      setEditingId(null)
      setForm(empty())
      setPanelOpen(false)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'unknown error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: number) => {
    if (!confirm('삭제할까요?')) return
    try {
      await apiJson(`/api/workers/${id}`, { method: 'DELETE' })
      await load()
      if (editingId === id) {
        setEditingId(null)
        setForm(empty())
        setPanelOpen(false)
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'unknown error')
    }
  }

  return (
    <div className="mesPage">
      <header className="mesPageHead">
        <h1 className="mesPageTitle">작업자</h1>
        <p className="mesPageDesc">현장 작업자 코드 및 팀 정보를 관리합니다.</p>
      </header>

      <div className="mesToolbar">
        <button
          type="button"
          className="mesBtnPrimary"
          onClick={() => {
            setEditingId(null)
            setForm(empty())
            setPanelOpen(true)
          }}
        >
          새 작업자
        </button>
      </div>
      {err ? <div className="error mesBanner">{err}</div> : null}

      <div className="mesTableWrap mesTableScroll" style={{ marginTop: 16 }}>
        <table className="mesTable">
          <thead>
            <tr>
              <th>ID</th>
              <th>코드</th>
              <th>이름</th>
              <th>팀</th>
              <th>직급</th>
              <th>숙련도</th>
              <th>전화</th>
              <th>입사일</th>
              <th>상태</th>
              <th className="mesThActions">작업</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={10} className="muted">
                  로딩 중…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={10} className="muted">
                  데이터 없음
                </td>
              </tr>
            ) : (
              items.map((r) => (
                <tr key={r.id}>
                  <td className="mono">{r.id}</td>
                  <td className="mono">{r.workerCode}</td>
                  <td>{r.workerName}</td>
                  <td>{r.team ?? '—'}</td>
                  <td>{r.position ?? '—'}</td>
                  <td>{r.skillLevel ?? '—'}</td>
                  <td className="mono">{r.phone ?? '—'}</td>
                  <td>{r.hireDate ? new Date(r.hireDate).toLocaleDateString() : '—'}</td>
                  <td>{r.status}</td>
                  <td className="mesTdActions">
                    <button
                      type="button"
                      className="mesBtnSm"
                      onClick={() => {
                        setEditingId(r.id)
                        setForm({
                          workerCode: r.workerCode,
                          workerName: r.workerName,
                          team: r.team ?? '',
                          position: r.position ?? '',
                          skillLevel: r.skillLevel ?? '',
                          phone: r.phone ?? '',
                          hireDate: r.hireDate ? new Date(r.hireDate).toISOString().slice(0, 10) : '',
                          status: r.status,
                        })
                        setPanelOpen(true)
                      }}
                    >
                      수정
                    </button>
                    <button type="button" className="mesBtnSm mesBtnDanger" onClick={() => void remove(r.id)}>
                      삭제
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {panelOpen ? (
        <div className="mesModalRoot" role="presentation">
          <button
            type="button"
            className="mesModalBackdrop"
            aria-label="닫기"
            onClick={() => {
              setEditingId(null)
              setForm(empty())
              setPanelOpen(false)
            }}
          />
          <div className="mesModalDialog" role="dialog" aria-modal="true" aria-labelledby="mes-worker-modal-title">
            <div className="mesModalHead">
              <div>
                <h2 className="mesModalTitle" id="mes-worker-modal-title">
                  {editingId == null ? '작업자 등록' : `작업자 수정 (ID ${editingId})`}
                </h2>
              </div>
              <div className="mesModalHeadActions">
                <button type="button" className="mesBtnPrimary" disabled={saving} onClick={() => void save()}>
                  {saving ? '저장 중…' : '저장'}
                </button>
                <button
                  type="button"
                  className="mesBtnSecondary"
                  onClick={() => {
                    setEditingId(null)
                    setForm(empty())
                    setPanelOpen(false)
                  }}
                >
                  취소
                </button>
                <button
                  type="button"
                  className="mesBtnGhost"
                  onClick={() => {
                    setEditingId(null)
                    setForm(empty())
                    setPanelOpen(false)
                  }}
                >
                  닫기
                </button>
              </div>
            </div>
            <div className="mesModalBody">
              <div className="mesFieldRow mesFieldRow3">
                <label className="mesLabel">
                  사번/코드
                  <input className="mesInput" value={form.workerCode} onChange={(ev) => setForm((f) => ({ ...f, workerCode: ev.target.value }))} />
                </label>
                <label className="mesLabel">
                  이름
                  <input className="mesInput" value={form.workerName} onChange={(ev) => setForm((f) => ({ ...f, workerName: ev.target.value }))} />
                </label>
                <label className="mesLabel">
                  상태
                  <input className="mesInput" value={form.status} onChange={(ev) => setForm((f) => ({ ...f, status: ev.target.value }))} />
                </label>
              </div>
              <div className="mesFieldRow mesFieldRow3">
                <label className="mesLabel">
                  팀
                  <input className="mesInput" value={form.team} onChange={(ev) => setForm((f) => ({ ...f, team: ev.target.value }))} />
                </label>
                <label className="mesLabel">
                  직급
                  <input className="mesInput" value={form.position} onChange={(ev) => setForm((f) => ({ ...f, position: ev.target.value }))} />
                </label>
                <label className="mesLabel">
                  숙련도
                  <input className="mesInput" value={form.skillLevel} onChange={(ev) => setForm((f) => ({ ...f, skillLevel: ev.target.value }))} />
                </label>
              </div>
              <div className="mesFieldRow">
                <label className="mesLabel">
                  전화
                  <input className="mesInput" value={form.phone} onChange={(ev) => setForm((f) => ({ ...f, phone: ev.target.value }))} />
                </label>
                <label className="mesLabel">
                  입사일
                  <input className="mesInput" type="date" value={form.hireDate} onChange={(ev) => setForm((f) => ({ ...f, hireDate: ev.target.value }))} />
                </label>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
