import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  RefreshCw,
  UserX,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import {
  getAllowedNextStatuses,
  normalizeScheduleStatus,
  SCHEDULE_STATUS_META,
} from '../constants/scheduleStatus'
import { useUpdateScheduleStatusMutation } from '../hooks/useSchedules'
import { getApiErrorMessage } from '../services/apiClient'
import {
  formatIndonesianFullDate,
  formatTimeRangeWIB,
} from '../services/schedulingService'
import type {
  Role,
  ScheduleStatus,
  ScheduleWithRelations,
} from '../types/scheduling'
import { AdminModal } from './AdminModal'
import { CancelScheduleConfirmModal } from './CancelScheduleConfirmModal'

export { CancelScheduleConfirmModal }

export function ScheduleStatusBadge({
  status,
  uppercase = false,
}: {
  status: string | boolean
  uppercase?: boolean
}) {
  const normalized = normalizeScheduleStatus(status)
  const meta = SCHEDULE_STATUS_META[normalized]
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
        uppercase ? 'uppercase tracking-wide' : ''
      } ${meta.badgeClassName}`}
    >
      {meta.label}
    </span>
  )
}

function StatusOptionIcon({ status }: { status: ScheduleStatus }) {
  switch (status) {
    case 'COMPLETED':
      return <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
    case 'CANCELLED':
      return <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
    case 'NO_SHOW':
      return <UserX className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
    default:
      return <Clock3 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
  }
}

interface UpdateScheduleStatusModalProps {
  schedule: ScheduleWithRelations | null
  role?: Role
  onClose: () => void
  onSuccess?: (updated: ScheduleWithRelations) => void
}

export function UpdateScheduleStatusModal({
  schedule,
  role,
  onClose,
  onSuccess,
}: UpdateScheduleStatusModalProps) {
  const [confirmingCancelForId, setConfirmingCancelForId] = useState<
    number | null
  >(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const options = schedule
    ? getAllowedNextStatuses(schedule.status, role)
    : []
  const isConfirmingCancel = Boolean(
    schedule && confirmingCancelForId === schedule.id,
  )

  const handleCloseAll = () => {
    if (isSubmitting) return
    setConfirmingCancelForId(null)
    onClose()
  }

  return (
    <>
      <AdminModal
        open={Boolean(schedule) && !isConfirmingCancel}
        title={
          schedule?.status === 'COMPLETED'
            ? 'Koreksi Status Jadwal'
            : 'Perbarui Status Jadwal'
        }
        subtitle="Perubahan status manual akan langsung tercatat di Audit Log."
        onClose={handleCloseAll}
      >
        {schedule && !isConfirmingCancel && (
          <UpdateScheduleStatusModalBody
            key={`${schedule.id}-${schedule.status}`}
            schedule={schedule}
            options={options}
            onClose={handleCloseAll}
            onSuccess={onSuccess}
            onRequestCancelConfirm={() => setConfirmingCancelForId(schedule.id)}
            onPendingChange={setIsSubmitting}
          />
        )}
      </AdminModal>

      <CancelScheduleConfirmModal
        schedule={isConfirmingCancel ? schedule : null}
        onClose={handleCloseAll}
        onSuccess={onSuccess}
      />
    </>
  )
}

function UpdateScheduleStatusModalBody({
  schedule,
  options,
  onClose,
  onSuccess,
  onRequestCancelConfirm,
  onPendingChange,
}: {
  schedule: ScheduleWithRelations
  options: ScheduleStatus[]
  onClose: () => void
  onSuccess?: (updated: ScheduleWithRelations) => void
  onRequestCancelConfirm: () => void
  onPendingChange: (pending: boolean) => void
}) {
  const statusMutation = useUpdateScheduleStatusMutation()
  const [selected, setSelected] = useState<ScheduleStatus | null>(
    options[0] ?? null,
  )
  const [error, setError] = useState('')

  const handleConfirm = async () => {
    if (!selected || statusMutation.isPending) return
    if (selected === 'CANCELLED') {
      setError('')
      onRequestCancelConfirm()
      return
    }
    setError('')
    onPendingChange(true)
    try {
      const updated = await statusMutation.mutateAsync({
        id: schedule.id,
        status: selected,
      })
      onPendingChange(false)
      onSuccess?.(updated)
      onClose()
    } catch (err) {
      onPendingChange(false)
      setError(getApiErrorMessage(err, 'Gagal memperbarui status jadwal.'))
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/70 p-3 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wide">
            Klien {schedule.client.kodeKlien}: {schedule.client.nama}
          </p>
          <ScheduleStatusBadge status={schedule.status} />
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {schedule.profession.nama} • {schedule.service.namaLayanan} (
          {schedule.room.namaRuangan})
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {formatIndonesianFullDate(schedule.tanggal)} •{' '}
          {formatTimeRangeWIB(schedule.waktuMulai, schedule.waktuSelesai)}
        </p>
      </div>

      {schedule.status === 'COMPLETED' && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-3 py-2.5 text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Jadwal ini sudah berstatus <strong>Selesai</strong>. Sebagai Admin,
            Anda dapat mengoreksi status menjadi <strong>Dibatalkan</strong>{' '}
            atau <strong>Tidak Hadir</strong> jika ditemukan ketidaksesuaian.
          </p>
        </div>
      )}

      {options.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-2">
          Status jadwal ini sudah bersifat final dan tidak dapat diubah lagi.
        </p>
      ) : (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Pilih Status Baru
          </p>
          {options.map((statusOption) => {
            const meta = SCHEDULE_STATUS_META[statusOption]
            const active = selected === statusOption
            return (
              <button
                key={statusOption}
                type="button"
                disabled={statusMutation.isPending}
                onClick={() => setSelected(statusOption)}
                className={`w-full rounded-xl p-3 border text-left flex items-start gap-2.5 transition ${
                  active
                    ? meta.optionActiveClassName
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="mt-0.5">
                  <StatusOptionIcon status={statusOption} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {meta.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {meta.description}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300"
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
          Batal
        </button>
        {options.length > 0 && (
          <button
            type="button"
            disabled={!selected || statusMutation.isPending}
            onClick={() => void handleConfirm()}
            className={`flex-1 h-10 rounded-lg text-white text-xs font-semibold shadow-sm transition flex items-center justify-center gap-1.5 disabled:opacity-60 ${
              selected === 'CANCELLED'
                ? 'bg-[#EA4335] hover:bg-red-600'
                : 'bg-[#1D74F5] hover:bg-[#1663D6]'
            }`}
          >
            {statusMutation.isPending ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Menyimpan…</span>
              </>
            ) : (
              <span>
                {selected === 'CANCELLED' ? 'Batalkan Jadwal' : 'Simpan Status'}
              </span>
            )}
          </button>
        )}
      </div>
    </div>
  )
}
