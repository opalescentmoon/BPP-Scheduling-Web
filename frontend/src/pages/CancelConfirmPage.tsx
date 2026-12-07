import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import { useScheduling } from '../context/schedulingStore'
import { useDeleteScheduleMutation } from '../hooks/useSchedules'
import { getApiErrorMessage } from '../services/apiClient'
import {
  formatIndonesianFullDate,
  formatTimeRangeWIB,
  isScheduleLocked,
} from '../services/schedulingService'

export function CancelConfirmPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { getScheduleById, rememberCancelledSchedule } = useScheduling()
  const deleteMutation = useDeleteScheduleMutation()
  const [error, setError] = useState('')

  const schedule = id ? getScheduleById(Number(id)) : undefined
  const locked = schedule ? isScheduleLocked(schedule.tanggal) : false

  const handleConfirmCancel = async () => {
    if (!schedule || locked || deleteMutation.isPending) return
    setError('')
    try {
      await deleteMutation.mutateAsync(schedule.id)
      rememberCancelledSchedule(schedule)
      navigate('/schedule/cancelled', { replace: true })
    } catch (err) {
      setError(getApiErrorMessage(err, 'Gagal membatalkan jadwal.'))
    }
  }

  return (
    <MobileShell>
      <MobileHeader title="Pembatalan Jadwal" />

      <main className="flex-1 px-6 pt-8 pb-10 flex flex-col items-center overflow-y-auto">
        <div className="w-full bg-white dark:bg-slate-800/90 rounded-2xl p-6 border border-slate-100 dark:border-slate-800 shadow-[0_4px_20px_rgba(15,23,42,0.05)] text-center">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
            Apakah Anda yakin
            <br />
            ingin membatalkan
            <br />
            jadwal ini?
          </h2>

          {schedule && (
            <div className="mt-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2.5 text-[11px] text-slate-500 dark:text-slate-400">
              <p className="font-bold text-slate-800 dark:text-slate-200">
                Klien {schedule.client.kodeKlien}: {schedule.client.nama}
              </p>
              <p className="mt-0.5">{schedule.profession.nama}</p>
              <p className="mt-0.5">
                {formatIndonesianFullDate(schedule.tanggal)} •{' '}
                {formatTimeRangeWIB(schedule.waktuMulai, schedule.waktuSelesai)}
              </p>
            </div>
          )}

          {(error || locked || !schedule) && (
            <div
              role="alert"
              className="mt-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-[11px] text-red-600 dark:text-red-300"
            >
              {error ||
                (!schedule
                  ? 'Jadwal tidak ditemukan atau sudah dibatalkan.'
                  : 'Jadwal pada hari ini (hari-H) atau yang sudah lewat tidak dapat dibatalkan.')}
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="h-10 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] active:scale-[0.98] text-white text-xs font-semibold transition"
            >
              Tidak, kembali
            </button>

            <button
              type="button"
              onClick={() => void handleConfirmCancel()}
              disabled={!schedule || locked || deleteMutation.isPending}
              className="h-10 rounded-lg bg-[#EA4335] hover:bg-red-600 active:scale-[0.98] text-white text-xs font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {deleteMutation.isPending ? 'Membatalkan…' : 'Ya, batalkan'}
            </button>
          </div>
        </div>

        <div className="mt-8 text-center text-[11px] leading-relaxed text-slate-400 max-w-67.5 space-y-2">
          <p className="font-medium">Peringatan:</p>
          <p>
            Jadwal yang telah dibatalkan tidak akan dapat dikembalikan dan harus
            di-daftarkan kembali secara manual.
          </p>
        </div>
      </main>
    </MobileShell>
  )
}
