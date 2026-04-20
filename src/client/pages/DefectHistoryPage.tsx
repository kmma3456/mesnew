import { ReadonlyDataPage } from '../ui/ReadonlyDataPage'

type Row = {
  id: number
  productionLotId: number
  processId: number
  defectTypeId: number
  qty: number
  workerId: number | null
  workCenterId: number | null
  detectedAt: string | null
  processResultId: number | null
  remark: string | null
  createdAt: string
  lot?: { lotNo: string }
  process?: { processCode: string; processName: string }
  defectType?: { defectCode: string; defectName: string }
  worker?: { workerCode: string; workerName: string } | null
  workCenter?: { centerCode: string; centerName: string } | null
}

function fmtDate(v?: string | null) {
  if (!v) return '—'
  return String(v).replace('T', ' ').slice(0, 19)
}

export function DefectHistoryPage() {
  return (
    <ReadonlyDataPage<Row>
      title="불량 이력"
      description="공정 실적 등록 시 기록된 불량 상세 이력(조회 전용)."
      fetchPath="/api/defect-histories"
      columns={[
        { header: 'LOT', cell: (r) => r.lot?.lotNo ?? r.productionLotId },
        {
          header: '공정',
          cell: (r) => (r.process ? `${r.process.processCode} · ${r.process.processName}` : r.processId),
        },
        {
          header: '불량유형',
          cell: (r) =>
            r.defectType ? `${r.defectType.defectCode} · ${r.defectType.defectName}` : r.defectTypeId,
        },
        { header: '수량', cell: (r) => r.qty },
        { header: '작업자', cell: (r) => (r.worker ? `${r.worker.workerCode} · ${r.worker.workerName}` : '—') },
        { header: '작업장', cell: (r) => (r.workCenter ? `${r.workCenter.centerCode}` : '—') },
        { header: '검출시각', cell: (r) => fmtDate(r.detectedAt) },
        { header: '비고', cell: (r) => r.remark ?? '—' },
        { header: '등록시각', cell: (r) => fmtDate(r.createdAt) },
      ]}
    />
  )
}
