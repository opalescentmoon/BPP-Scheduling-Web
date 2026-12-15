import { AlertTriangle, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import {
  normalizeScheduleStatus,
  SCHEDULE_STATUS_META,
} from '../constants/scheduleStatus'
import { useUpdateScheduleStatusMutation } from '../hooks/useSchedules'
import { getApiErrorMessage } from '../services/apiClient'
import {
  formatIndonesianFullDate,
  formatTimeRangeWIB,
} from '../services/schedulingService'
import type { ScheduleWithRelations } from '../types/scheduling'
import { AdminModal } from './AdminModal'

interface CancelScheduleConfirmModalProps {
  schedule: ScheduleWithRelations | null
  onClose: () => void
  onSuccess?: (updated: ScheduleWithRelations) => void
}

export function CancelScheduleConfirmModal({
  schedule,
  onClose,
  onSuccess,
}: CancelScheduleConfirmModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleClose = () => {
    if (isSubmitting) return
    onClose()
  }

  return (
    <AdminModal
      open={Boolean(schedule)}
      title="Konfirmasi Pembatalan Jadwal"
      subtitle="Tinjau kembali detail jadwal sebelum membatalkan."
      onClose={handleClose}
    >
      {schedule && (
        <CancelScheduleConfirmModalBody
          key={`${schedule.id}-${schedule.status}`}
          schedule={schedule}
          onClose={onClose}
          onSuccess={onSuccess}
          onPendingChange={setIsSubmitting}
        />
      )}
    </AdminModal>
  )
}

function CancelScheduleConfirmModalBody({
  schedule,
  onClose,
  onSuccess,
  onPendingChange,
}: {
  schedule: ScheduleWithRelations
  onClose: () => void
  onSuccess?: (updated: ScheduleWithRelations) => void
  onPendingChange: (pending: boolean) => void
}) {
  const statusMutation = useUpdateScheduleStatusMutation()
  const [error, setError] = useState('')

  const statusMeta =
    SCHEDULE_STATUS_META[normalizeScheduleStatus(schedule.status)]

  const handleConfirmCancel = async () => {
    if (statusMutation.isPending) return
    setError('')
    onPendingChange(true)
    try {
      const updated = await statusMutation.mutateAsync({
        id: schedule.id,
        status: 'CANCELLED',
      })
      onPendingChange(false)
      onSuccess?.(updated)
      onClose()
    } catch (err) {
      onPendingChange(false)
      setError(getApiErrorMessage(err, 'Gagal membatalkan jadwal.'))
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-500 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs font-bold text-slate-900 dark:text-white">
            Apakah Anda yakin ingin membatalkan jadwal ini?
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Status jadwal akan diubah menjadi <strong>Dibatalkan</strong> secara
            permanen, slot ruangan akan dibebaskan, dan perubahan ini akan
            tercatat ke riwayat perubahan (Audit Log).
          </p>
        </div>
      </div>

      {/* Ringkasan Detail Jadwal */}
      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/70 p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-slate-700/70">
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-slate-400">
              Klien / Pasien
            </p>
            <p className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wide leading-snug mt-0.5">
              {schedule.client.kodeKlien}: {schedule.client.nama}
            </p>
          </div>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${statusMeta.badgeClassName}`}
          >
            {statusMeta.label}
          </span>
        </div>

        <dl className="space-y-1.5 text-[11px]">
          <div className="flex items-start justify-between gap-3">
            <dt className="text-slate-400 shrink-0">Psikolog / Terapis</dt>
            <dd className="font-semibold text-slate-700 dark:text-slate-200 text-right">
              {schedule.profession.nama}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="text-slate-400 shrink-0">Jenis Layanan</dt>
            <dd className="font-semibold text-slate-700 dark:text-slate-200 text-right">
              {schedule.service.namaLayanan}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="text-slate-400 shrink-0">Tanggal</dt>
            <dd className="font-semibold text-slate-700 dark:text-slate-200 text-right">
              {formatIndonesianFullDate(schedule.tanggal)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="text-slate-400 shrink-0">Jam Sesi</dt>
            <dd className="font-semibold text-slate-700 dark:text-slate-200 text-right">
              {formatTimeRangeWIB(schedule.waktuMulai, schedule.waktuSelesai)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="text-slate-400 shrink-0">Ruangan</dt>
            <dd className="font-semibold text-slate-700 dark:text-slate-200 text-right">
              {schedule.room.namaRuangan}
            </dd>
          </div>
        </dl>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300 leading-relaxed"
        >
          {error}
        </div>
      )}

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          disabled={statusMutation.isPending}
          onClick={onClose}
          className="flex-1 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition disabled:opacity-60"
        >
          Batal / Kembali
        </button>
        <button
          type="button"
          disabled={statusMutation.isPending}
          onClick={() => void handleConfirmCancel()}
          className="flex-1 h-10 rounded-lg bg-[#EA4335] hover:bg-red-600 active:scale-[0.99] text-white text-xs font-semibold shadow-sm transition flex items-center justify-center gap-1.5 disabled:opacity-60"
        >
          {statusMutation.isPending ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Membatalkan…</span>
            </>
          ) : (
            <span>Ya, Batalkan Jadwal</span>
          )}
        </button>
      </div>
    </div>
  )
}
