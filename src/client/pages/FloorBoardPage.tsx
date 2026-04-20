import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiJson } from '../lib/api'
import pkg from '../../../package.json'

type Health = { ok: boolean; time: string }
type Plan = {
  id: number
  planNo: string
  planQty: number
  startDate: string
  endDate: string
  status: string
  product?: { productCode: string; productName: string }
}
type WorkOrder = {
  id: number
  woNo: string
  planId: number | null
  orderQty: number
  completedQty: number
  status: string
  product?: { productCode: string; productName: string }
  plan?: { planNo: string; startDate: string; endDate: string }
  workCenter?: { centerCode: string; centerName: string } | null
  assignedWorkers?: { worker: { workerName: string } }[]
}
type Lot = {
  id: number
  status: string
  createdAt: string
  woId: number | null
  lotNo: string
  goodQty: number
  defectQty: number
  lotQty: number
}
type ProcessResult = { id: number; createdAt: string; goodQty: number; defectQty: number }
type WcRow = {
  id: number
  centerCode: string
  centerName: string
  centerType: string
  useYn: 'Y' | 'N'
}
type ShipmentRow = {
  id: number
  shipmentNo: string
  status: string
  details: { qty: number }[]
}

const toYmd = (d: Date) => {
  const y = d.getFullYear()
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${y}-${m}-${day}`
}

const parseDateSafe = (v: string) => {
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

const startOfToday = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

const woStatusLabel = (s: string) => {
  if (s === 'READY') return '대기'
  if (s === 'IN_PROGRESS') return '진행'
  if (s === 'DONE') return '완료'
  if (s === 'HOLD') return '보류'
  return s
}

const lotStatusLabel = (s: string) => {
  if (s === 'CREATED') return '생성'
  if (s === 'IN_PROGRESS') return '진행'
  if (s === 'DONE') return '완료'
  if (s === 'OUTSOURCING') return '외주'
  return s
}

const REFRESH_MS = 45_000

const BRAND = import.meta.env.VITE_FLOOR_BRAND ?? 'HANA-TECH'

function IconRefresh({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 12a8 8 0 0 1 8-8V2l3 3-3 3V7a6 6 0 1 0 1.8 4.2"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconBell({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 22a2.5 2.5 0 0 0 2.45-2H9.55A2.5 2.5 0 0 0 12 22Zm7-5V11a7 7 0 1 0-14 0v6l-2 2h18l-2-2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconSliders({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M4 14h4m4-5h4m4 9h4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

function IconExpand({ className }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M9 3H3v6M15 21h6v-6M21 3l-6 6M3 21l6-6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconChip({ className }: { className?: string }) {
  return (
    <svg className={className} width="36" height="36" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="1.25" opacity="0.5" />
      <path d="M9 9h6v6H9z" fill="currentColor" opacity="0.35" />
    </svg>
  )
}

function IconAlertTriangle({ className }: { className?: string }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 4L4 20h16L12 4z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        fill="rgba(248, 113, 113, 0.12)"
      />
      <path d="M12 10v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="12" cy="17.5" r="1" fill="currentColor" />
    </svg>
  )
}

type RingProps = {
  pct: number
  size?: number
  stroke?: number
  className?: string
  accent?: string
}

/** 스크린 보드용 시안 (레퍼런스 #00E5FF 계열) */
const C_CYAN = '#00e5ff'

function RingGauge({ pct, size = 112, stroke = 9, className, accent = C_CYAN }: RingProps) {
  const p = Math.min(100, Math.max(0, pct))
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c * (1 - p / 100)
  const cx = size / 2
  const cy = size / 2
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden
    >
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={accent}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${cx} ${cy})`}
        style={{ filter: `drop-shadow(0 0 10px ${accent}55)` }}
      />
    </svg>
  )
}

export function FloorBoardPage() {
  const [health, setHealth] = useState<Health | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [plans, setPlans] = useState<Plan[]>([])
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([])
  const [lots, setLots] = useState<Lot[]>([])
  const [results, setResults] = useState<ProcessResult[]>([])
  const [workCenters, setWorkCenters] = useState<WcRow[]>([])
  const [shipments, setShipments] = useState<ShipmentRow[]>([])
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [clock, setClock] = useState(() => new Date())
  const [pingMs, setPingMs] = useState<number | null>(null)
  const [refreshDeadline, setRefreshDeadline] = useState(() => Date.now() + REFRESH_MS)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 1000)
    return () => window.clearInterval(id)
  }, [])

  const secToRefresh = useMemo(
    () => Math.max(0, Math.ceil((refreshDeadline - Date.now()) / 1000)),
    [refreshDeadline, tick],
  )

  const load = useCallback(async () => {
    const t0 = performance.now()
    try {
      const [healthRes, planRes, woRes, lotsRes, prRes, wcRes, shipRes] = await Promise.all([
        fetch('/api/health'),
        apiJson<{ ok: boolean; items: Plan[] }>('/api/production-plans'),
        apiJson<{ ok: boolean; items: WorkOrder[] }>('/api/work-orders'),
        apiJson<{ ok: boolean; items: Lot[] }>('/api/lots'),
        apiJson<{ ok: boolean; items: ProcessResult[] }>('/api/process-results'),
        apiJson<{ ok: boolean; items: WcRow[] }>('/api/work-centers'),
        apiJson<{ ok: boolean; items: ShipmentRow[] }>('/api/shipments'),
      ])
      if (!healthRes.ok) throw new Error(`HTTP ${healthRes.status}`)
      setHealth((await healthRes.json()) as Health)
      setPlans(planRes.items)
      setWorkOrders(woRes.items)
      setLots(lotsRes.items)
      setResults(prRes.items)
      setWorkCenters(wcRes.items)
      setShipments(shipRes.items)
      setLastUpdated(new Date())
      setRefreshDeadline(Date.now() + REFRESH_MS)
      setErr(null)
      setPingMs(Math.min(9999, Math.round(performance.now() - t0)))
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'unknown error')
      setPingMs(null)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const t = window.setInterval(() => void load(), REFRESH_MS)
    return () => window.clearInterval(t)
  }, [load])

  useEffect(() => {
    const t = window.setInterval(() => setClock(new Date()), 1000)
    return () => window.clearInterval(t)
  }, [])

  const toggleFullscreen = useCallback(() => {
    const root = document.documentElement
    if (document.fullscreenElement) void document.exitFullscreen()
    else void root.requestFullscreen().catch(() => {})
  }, [])

  const planById = useMemo(() => new Map(plans.map((p) => [p.id, p])), [plans])

  const lotByWoId = useMemo(() => {
    const m = new Map<number, Lot[]>()
    for (const l of lots) {
      if (l.woId == null) continue
      const arr = m.get(l.woId) ?? []
      arr.push(l)
      m.set(l.woId, arr)
    }
    return m
  }, [lots])

  const woKpi = useMemo(() => {
    const c = { ready: 0, inProgress: 0, done: 0, hold: 0, total: workOrders.length }
    for (const w of workOrders) {
      if (w.status === 'READY') c.ready += 1
      else if (w.status === 'IN_PROGRESS') c.inProgress += 1
      else if (w.status === 'DONE') c.done += 1
      else if (w.status === 'HOLD') c.hold += 1
    }
    return c
  }, [workOrders])

  const woDoneRatePct = useMemo(() => {
    if (woKpi.total === 0) return 0
    return Math.round((woKpi.done / woKpi.total) * 1000) / 10
  }, [woKpi])

  const delayRisk = useMemo(() => {
    const today = startOfToday()
    let latePlans = 0
    for (const p of plans) {
      if (p.status === 'CLOSED') continue
      const end = parseDateSafe(p.endDate)
      if (!end) continue
      const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate())
      if (endDay < today) latePlans += 1
    }
    let lateWos = 0
    for (const w of workOrders) {
      if (w.status === 'DONE') continue
      const p = w.planId != null ? planById.get(w.planId) : null
      if (!p) continue
      const end = parseDateSafe(p.endDate)
      if (!end) continue
      const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate())
      if (endDay < today) lateWos += 1
    }
    const samples: { key: string; text: string; tone: 'danger' | 'warn' }[] = []
    for (const p of plans) {
      if (samples.length >= 8) break
      if (p.status === 'CLOSED') continue
      const end = parseDateSafe(p.endDate)
      if (!end) continue
      const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate())
      if (endDay >= today) continue
      samples.push({
        key: `p-${p.id}`,
        text: `계획 ${p.planNo} 종료일 경과 (${String(p.endDate).slice(0, 10)})`,
        tone: 'danger',
      })
    }
    for (const w of workOrders) {
      if (samples.length >= 8) break
      if (w.status === 'DONE') continue
      const p = w.planId != null ? planById.get(w.planId) : null
      if (!p) continue
      const end = parseDateSafe(p.endDate)
      if (!end) continue
      const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate())
      if (endDay >= today) continue
      samples.push({
        key: `w-${w.id}`,
        text: `지시 ${w.woNo} · 계획 종료일 경과 · ${woStatusLabel(w.status)}`,
        tone: 'warn',
      })
    }
    return { latePlans, lateWos, totalRisk: latePlans + lateWos, samples }
  }, [plans, workOrders, planById])

  const resultBuckets = useMemo(() => {
    const map = new Map<string, { good: number; defect: number }>()
    for (const r of results) {
      const key = toYmd(new Date(r.createdAt))
      const x = map.get(key) ?? { good: 0, defect: 0 }
      x.good += r.goodQty
      x.defect += r.defectQty
      map.set(key, x)
    }
    return map
  }, [results])

  const defectMetrics = useMemo(() => {
    const windowSum = (startDaysAgo: number, len: number) => {
      let g = 0
      let d = 0
      const t = startOfToday()
      for (let i = 0; i < len; i++) {
        const day = new Date(t)
        day.setDate(day.getDate() - startDaysAgo - i)
        const b = resultBuckets.get(toYmd(day))
        if (b) {
          g += b.good
          d += b.defect
        }
      }
      return { g, d }
    }
    const last7 = windowSum(0, 7)
    const prev7 = windowSum(7, 7)
    const sumLast7 = last7.g + last7.d
    const rate = sumLast7 === 0 ? 0 : last7.d / sumLast7
    const ratePrev = prev7.g + prev7.d === 0 ? null : prev7.d / (prev7.g + prev7.d)
    const deltaPp = ratePrev == null ? null : (rate - ratePrev) * 100
    return { rate, deltaPp, last7Good: last7.g, sumLast7 }
  }, [resultBuckets])

  const resultKpi = useMemo(() => {
    const today = new Date()
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (6 - i))
      return { ymd: toYmd(d), good: 0, defect: 0 }
    })
    const idx = new Map(days.map((d, i) => [d.ymd, i]))
    for (const r of results) {
      const key = toYmd(new Date(r.createdAt))
      const i = idx.get(key)
      if (i == null) continue
      days[i].good += r.goodQty
      days[i].defect += r.defectQty
    }
    const max = Math.max(1, ...days.map((d) => d.good + d.defect))
    return { days, max }
  }, [results])

  const openPlanTargetQty = useMemo(() => {
    return plans.filter((p) => p.status !== 'CLOSED').reduce((a, p) => a + p.planQty, 0)
  }, [plans])

  const estThroughputPerHour = useMemo(() => {
    if (defectMetrics.last7Good <= 0) return 0
    return Math.max(0, Math.round(defectMetrics.last7Good / (7 * 24)))
  }, [defectMetrics.last7Good])

  const logistics = useMemo(() => {
    let readyQty = 0
    let readyN = 0
    let shippedQty = 0
    let shippedN = 0
    for (const s of shipments) {
      const q = s.details.reduce((a, d) => a + d.qty, 0)
      if (s.status === 'READY') {
        readyN += 1
        readyQty += q
      } else if (s.status === 'SHIPPED') {
        shippedN += 1
        shippedQty += q
      }
    }
    return { readyQty, readyN, shippedQty, shippedN }
  }, [shipments])

  const outsourceLotCount = useMemo(() => lots.filter((l) => l.status === 'OUTSOURCING').length, [lots])

  const lineWorkCenters = useMemo(() => {
    return workCenters.filter((w) => w.useYn === 'Y' && w.centerType === 'LINE')
  }, [workCenters])

  const activeLineCodes = useMemo(() => {
    const set = new Set<string>()
    for (const w of workOrders) {
      if (w.status !== 'IN_PROGRESS') continue
      const c = w.workCenter?.centerCode
      if (c) set.add(c)
    }
    return set
  }, [workOrders])

  const activeLinesOnFloor = useMemo(() => {
    let n = 0
    for (const wc of lineWorkCenters) {
      if (activeLineCodes.has(wc.centerCode)) n += 1
    }
    return n
  }, [lineWorkCenters, activeLineCodes])

  const lineSlots = useMemo((): (WcRow | null)[] => {
    const sorted = [...lineWorkCenters].sort((a, b) => a.id - b.id)
    const slots: (WcRow | null)[] = sorted.slice(0, 3)
    while (slots.length < 3) slots.push(null)
    return slots
  }, [lineWorkCenters])

  const woProgressPct = (w: WorkOrder) => {
    const ls = lotByWoId.get(w.id) ?? []
    if (ls.length > 0) {
      const total = ls.reduce((acc, l) => acc + Math.max(0, l.lotQty), 0)
      const done = ls.reduce((acc, l) => acc + Math.max(0, l.goodQty + l.defectQty), 0)
      if (total > 0) {
        const pct = (done / total) * 100
        return Math.min(100, Math.max(0, Math.round(pct * 10) / 10))
      }
    }
    const o = Math.max(1, w.orderQty)
    const pct = (w.completedQty / o) * 100
    return Math.min(100, Math.max(0, Math.round(pct * 10) / 10))
  }

  const woLotSummary = (w: WorkOrder) => {
    const ls = lotByWoId.get(w.id)
    if (!ls || ls.length === 0) return '—'
    const first = ls[0]
    return `${first.lotNo} · ${lotStatusLabel(first.status)}`
  }

  const lotGoodDefect = (woId: number) => {
    const ls = lotByWoId.get(woId) ?? []
    return ls.reduce(
      (a, l) => ({ g: a.g + l.goodQty, d: a.d + l.defectQty }),
      { g: 0, d: 0 },
    )
  }

  const pickWoForCenter = (wc: WcRow | null): WorkOrder | null => {
    if (!wc) return null
    const list = workOrders.filter((w) => w.workCenter?.centerCode === wc.centerCode)
    const ing = list.find((w) => w.status === 'IN_PROGRESS')
    if (ing) return ing
    const ready = list.find((w) => w.status === 'READY')
    if (ready) return ready
    const hold = list.find((w) => w.status === 'HOLD')
    if (hold) return hold
    return list[0] ?? null
  }

  const statusRank = (s: string) => {
    if (s === 'IN_PROGRESS') return 0
    if (s === 'READY') return 1
    if (s === 'HOLD') return 2
    if (s === 'DONE') return 3
    return 9
  }

  const displayWorkOrders = useMemo(() => {
    return [...workOrders]
      .sort((a, b) => {
        const ra = statusRank(a.status)
        const rb = statusRank(b.status)
        if (ra !== rb) return ra - rb
        return b.id - a.id
      })
      .slice(0, 12)
  }, [workOrders])

  const defectPct = defectMetrics.rate * 100
  const yieldPct = useMemo(() => {
    const s = defectMetrics.sumLast7
    if (s === 0) return null
    return Math.round((defectMetrics.last7Good / s) * 1000) / 10
  }, [defectMetrics])

  const riskCount = delayRisk.totalRisk

  const sysTone = useMemo(() => {
    if (err || health?.ok === false) return 'crit' as const
    if (riskCount > 0) return 'warn' as const
    return 'ok' as const
  }, [err, health?.ok, riskCount])

  const sysLabel =
    sysTone === 'ok' ? 'OPTIMAL' : sysTone === 'warn' ? 'ATTENTION' : 'DEGRADED'

  return (
    <div className="mesFb">
      <div className="mesFb__bg" aria-hidden />

      <header className="mesFb__header">
        <div className="mesFb__brand">
          <div className="mesFb__brandLogo" aria-hidden>
            <span className="mesFb__brandHex" />
          </div>
          <div>
            <div className="mesFb__brandName">{BRAND}</div>
            <div className="mesFb__brandTag">MANUFACTURING EXECUTION · LIVE</div>
          </div>
        </div>

        <div className="mesFb__headerRight">
          <div className={`mesFb__sysPill mesFb__sysPill--${sysTone}`}>
            <span className="mesFb__sysDot" />
            System · {sysLabel}
          </div>
          <div className="mesFb__clock mono" aria-live="polite">
            {clock.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
          <div className="mesFb__toolbar">
            <button type="button" className="mesFb__iconBtn" onClick={() => void load()} title="새로고침">
              <IconRefresh />
            </button>
            <button type="button" className="mesFb__iconBtn" title="알림 (준비 중)" disabled>
              <IconBell />
            </button>
            <button type="button" className="mesFb__iconBtn" title="설정 (준비 중)" disabled>
              <IconSliders />
            </button>
            <button type="button" className="mesFb__iconBtn" onClick={toggleFullscreen} title="전체 화면">
              <IconExpand />
            </button>
          </div>
        </div>
      </header>

      <main className="mesFb__main">
      <section className="mesFb__topGrid" aria-label="요약 KPI">
        <article className="mesFb__heroCard mesFb__heroCard--prod">
          <div className="mesFb__cardHead">
            <span className="mesFb__pill mesFb__pill--cyan">PRODUCTION</span>
            <IconChip className="mesFb__cardIcon" />
          </div>
          <div className="mesFb__heroBody">
            <div>
              <div className="mesFb__heroMetric mono">
                {estThroughputPerHour > 0 ? `${estThroughputPerHour.toLocaleString()}` : '—'}{' '}
                <span className="mesFb__heroUnit">EA/H</span>
              </div>
              <div className="mesFb__heroTarget">TARGET · {openPlanTargetQty.toLocaleString()} EA</div>
            </div>
            <div className="mesFb__heroGauge">
              <div className="mesFb__ringWrap">
                <RingGauge pct={woDoneRatePct} size={120} stroke={10} accent={C_CYAN} />
                <div className="mesFb__ringLabel mono">{woKpi.total === 0 ? '—' : `${woDoneRatePct}%`}</div>
              </div>
              <div className="mesFb__heroSide">
                <span className="mesFb__heroSideLbl">지시 완료율</span>
                <span className="mesFb__heroSideVal mono">
                  완료 {woKpi.done} / 전체 {woKpi.total}
                </span>
              </div>
            </div>
          </div>
        </article>

        <article className="mesFb__heroCard mesFb__heroCard--log">
          <div className="mesFb__cardHead">
            <span className="mesFb__pill mesFb__pill--orange">LOGISTICS</span>
          </div>
          <ul className="mesFb__logList">
            <li>
              <span className="mesFb__logKey mesFb__logKey--warn">출하 대기</span>
              <span className="mesFb__logVal">
                {logistics.readyN}건 · {logistics.readyQty.toLocaleString()} EA
              </span>
            </li>
            <li>
              <span className="mesFb__logKey">출하 완료</span>
              <span className="mesFb__logVal">
                {logistics.shippedN}건 · {logistics.shippedQty.toLocaleString()} EA
              </span>
            </li>
            <li>
              <span className="mesFb__logKey mesFb__logKey--muted">외주 LOT</span>
              <span className="mesFb__logVal mono">{String(outsourceLotCount).padStart(2, '0')} 건</span>
            </li>
          </ul>
        </article>

        <article className="mesFb__heroCard mesFb__heroCard--qc">
          <div className="mesFb__cardHead">
            <span className="mesFb__pill mesFb__pill--green">QUALITY</span>
          </div>
          <div className="mesFb__qcRow">
            <div>
              <div className="mesFb__qcBig mesFb__qcBig--good mono">
                {yieldPct == null ? '—' : `${yieldPct}%`}
              </div>
              <div className="mesFb__qcLbl">YIELD (7D)</div>
            </div>
            <div>
              <div className="mesFb__qcBig mesFb__qcBig--bad mono">
                {defectMetrics.sumLast7 === 0 ? '—' : `${defectPct.toFixed(2)}%`}
              </div>
              <div className="mesFb__qcLbl">DEFECT (7D)</div>
            </div>
          </div>
          <div className="mesFb__qcFoot mono">
            GOOD {defectMetrics.last7Good.toLocaleString()} · DEF {Math.max(0, defectMetrics.sumLast7 - defectMetrics.last7Good).toLocaleString()}
            {defectMetrics.deltaPp == null
              ? ''
              : defectMetrics.deltaPp >= 0
                ? ` · ▲ ${defectMetrics.deltaPp.toFixed(2)}%p`
                : ` · ▼ ${Math.abs(defectMetrics.deltaPp).toFixed(2)}%p`}
          </div>
        </article>

        <article className="mesFb__heroCard mesFb__heroCard--res">
          <div className="mesFb__cardHead">
            <span className="mesFb__pill mesFb__pill--violet">RESOURCES</span>
          </div>
          <ul className="mesFb__resList">
            <li>
              <span className="mesFb__resBadge mesFb__resBadge--on">내장 라인</span>
              <span className="mesFb__resTxt">
                {woKpi.inProgress > 0 ? 'ACTIVE' : 'STANDBY'}
              </span>
            </li>
            <li>
              <span className="mesFb__resBadge">가동 라인</span>
              <span className="mesFb__resTxt mono">
                {activeLinesOnFloor}/{Math.max(1, lineWorkCenters.length)}
              </span>
            </li>
            <li>
              <span className="mesFb__resBadge">진행 지시</span>
              <span className="mesFb__resTxt mono">{woKpi.inProgress}건</span>
            </li>
          </ul>
        </article>
      </section>

      <section className="mesFb__section">
        <div className="mesFb__sectionBar">
          <span className="mesFb__liveBadge">REAL-TIME MONITORING</span>
          <h2 className="mesFb__sectionTitle">사내 조립 · 라인 / 설비</h2>
          <div className="mesFb__sectionRight">
            <span className="mesFb__legend">
              <span className="mesFb__legendItem">
                <span className="mesFb__dot mesFb__dot--run" /> 진행
              </span>
              <span className="mesFb__legendItem">
                <span className="mesFb__dot mesFb__dot--wait" /> 대기
              </span>
              <span className="mesFb__legendItem">
                <span className="mesFb__dot mesFb__dot--stop" /> 정지
              </span>
            </span>
            {lastUpdated ? (
              <span className="mesFb__lastUp mono">
                LAST UPDATE{' '}
                <time dateTime={lastUpdated.toISOString()}>{lastUpdated.toLocaleString('ko-KR')}</time>
              </span>
            ) : null}
          </div>
        </div>

        <div className="mesFb__lineGrid">
          {lineSlots.map((wc, i) => {
            const wo = pickWoForCenter(wc)
            const pct = wo ? woProgressPct(wo) : 0
            const gd = wo ? lotGoodDefect(wo.id) : { g: 0, d: 0 }
            const ringColor =
              wo?.status === 'IN_PROGRESS' ? C_CYAN : wo?.status === 'READY' ? '#60a5fa' : '#64748b'
            return (
              <article key={wc?.id ?? `empty-${i}`} className="mesFb__lineCard">
                <div className="mesFb__lineHead">
                  <div>
                    <div className="mesFb__lineName">{wc?.centerName ?? `${i + 1}번 라인`}</div>
                    <div className="mesFb__lineSub mono">
                      LOT · {wo ? woLotSummary(wo) : '—'} · {wo ? woStatusLabel(wo.status) : '—'}
                    </div>
                  </div>
                </div>
                <div className="mesFb__lineMid">
                  <div className="mesFb__lineRing">
                    <RingGauge pct={pct} size={168} stroke={12} accent={ringColor} />
                    <div className="mesFb__linePct mono">{wo ? `${pct}%` : '—'}</div>
                  </div>
                  <div className="mesFb__lineGrid2">
                    <div>
                      <div className="mesFb__cellLbl">목표 수량</div>
                      <div className="mesFb__cellVal mono">{wo ? wo.orderQty.toLocaleString() : '—'}</div>
                    </div>
                    <div>
                      <div className="mesFb__cellLbl">완료 수량</div>
                      <div className="mesFb__cellVal mesFb__cellVal--ok mono">
                        {wo ? wo.completedQty.toLocaleString() : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="mesFb__cellLbl">양품 (LOT)</div>
                      <div className="mesFb__cellVal mesFb__cellVal--ok mono">{gd.g.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="mesFb__cellLbl">불량 (LOT)</div>
                      <div className="mesFb__cellVal mesFb__cellVal--bad mono">{gd.d.toLocaleString()}</div>
                    </div>
                  </div>
                </div>
                <div className="mesFb__lineFoot">
                  <span className="mono">REF · {wc?.centerCode ?? `L${i + 1}`}</span>
                  <span className="mesFb__lineFootHint">실시간 집계</span>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <div className="mesFb__split">
        <section className="mesFb__panel mesFb__panel--alerts" aria-label="지연 주의">
          <div className="mesFb__panelHead">
            <span className="mesFb__panelTitle mesFb__panelTitle--withIcon">
              <IconAlertTriangle className="mesFb__panelIcon" />
              지연 · 주의
            </span>
            <span className="mesFb__panelCount mono">{riskCount}</span>
          </div>
          {delayRisk.samples.length === 0 ? (
            <p className="mesFb__panelEmpty">종료일이 지난 미완료 계획/지시가 없습니다.</p>
          ) : (
            <ul className="mesFb__alertList">
              {delayRisk.samples.map((s) => (
                <li key={s.key} className={`mesFb__alertItem mesFb__alertItem--${s.tone}`}>
                  {s.text}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mesFb__panel mesFb__panel--table" aria-label="작업지시">
          <div className="mesFb__panelHead">
            <span className="mesFb__panelTitle">작업지시</span>
            <span className="mesFb__panelHint mono">진행 · 대기 우선</span>
          </div>
          <div className="mesFb__tableScroll">
            <table className="mesFb__table">
              <thead>
                <tr>
                  <th>지시번호</th>
                  <th>품목</th>
                  <th>LOT</th>
                  <th>상태</th>
                  <th>진행률</th>
                  <th>작업장</th>
                </tr>
              </thead>
              <tbody>
                {displayWorkOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="mesFb__tableEmpty">
                      작업지시가 없습니다.
                    </td>
                  </tr>
                ) : (
                  displayWorkOrders.map((w) => (
                    <tr
                      key={w.id}
                      className={`mesFb__tr${w.status === 'IN_PROGRESS' ? ' mesFb__tr--run' : ''}`}
                    >
                      <td className="mono">{w.woNo}</td>
                      <td>{w.product?.productName ?? `품목#${w.id}`}</td>
                      <td className="mono">{woLotSummary(w)}</td>
                      <td>{woStatusLabel(w.status)}</td>
                      <td className="mono">{woProgressPct(w).toFixed(1)}%</td>
                      <td>{w.workCenter?.centerName ?? '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mesFb__panel mesFb__panel--trend" aria-label="최근 7일 추이">
          <div className="mesFb__panelHead">
            <span className="mesFb__panelTitle">최근 7일 양품 · 불량</span>
          </div>
          <div className="mesFb__miniBars">
            {resultKpi.days.map((d) => {
              const sum = d.good + d.defect
              const h = Math.round((sum / resultKpi.max) * 100)
              return (
                <div key={d.ymd} className="mesFb__miniCol" title={`${d.ymd} · G${d.good} D${d.defect}`}>
                  <div className="mesFb__miniChart">
                    <div
                      className="mesFb__miniStack"
                      style={{
                        height: `${Math.max(h, sum > 0 ? 10 : 0)}%`,
                        minHeight: sum > 0 ? 4 : 0,
                      }}
                    >
                      {sum > 0 ? (
                        d.good > 0 && d.defect > 0 ? (
                          <>
                            <div className="mesFb__miniSeg mesFb__miniSeg--g" style={{ flex: d.good }} />
                            <div className="mesFb__miniSeg mesFb__miniSeg--d" style={{ flex: d.defect }} />
                          </>
                        ) : d.good > 0 ? (
                          <div className="mesFb__miniSeg mesFb__miniSeg--g" style={{ flex: 1 }} />
                        ) : (
                          <div className="mesFb__miniSeg mesFb__miniSeg--d" style={{ flex: 1 }} />
                        )
                      ) : null}
                    </div>
                  </div>
                  <div className="mesFb__miniTick mono">{d.ymd.slice(5)}</div>
                </div>
              )
            })}
          </div>
        </section>
      </div>
      </main>

      <footer className="mesFb__footer">
        <div className="mesFb__footerStrip mono">
          <span>V{pkg.version}-STABLE</span>
          <span className="mesFb__footerSep">│</span>
          <span>SYS HEALTH {health?.ok === false ? '0' : '100'}%</span>
          <span className="mesFb__footerSep">│</span>
          <span>NODE_01_ACTIVE</span>
          <span className="mesFb__footerSep">│</span>
          <span>LATENCY {pingMs == null ? '—' : `${pingMs}MS`}</span>
          <span className="mesFb__footerSep">│</span>
          <span>AUTO {secToRefresh}s</span>
        </div>
        <div className="mesFb__footerActions">
          <Link to="/" className="mesFb__btn mesFb__btn--primary">
            관리
          </Link>
          <button type="button" className="mesFb__btn mesFb__btn--primary" onClick={() => void load()}>
            새로고침
          </button>
        </div>
      </footer>
    </div>
  )
}
