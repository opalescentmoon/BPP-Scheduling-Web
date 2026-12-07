import { ClipboardCheck } from 'lucide-react'
import { useMemo } from 'react'
import { MobileHeader } from '../../components/MobileHeader'
import { MobileShell } from '../../components/MobileShell'
import {
  EmptyStateCard,
  ErrorBanner,
  ListSkeleton,
} from '../../components/StateCards'
import { useRoleSchedulesState } from '../../hooks/useDashboardData'
import { getApiErrorMessage } from '../../services/apiClient'
import {
  formatIndonesianFullDate,
  formatTimeRangeWIB,
} from '../../services/schedulingService'

export function OwnerHistoryPage() {
  const { schedules, isLoading, isError, error, refetch } =
    useRoleSchedulesState()

  const completedSchedules = useMemo(
    () => schedules.filter((s) => s.status),
    [schedules],
  )

  return (
    <MobileShell>
      <MobileHeader title="Riwayat Jadwal Pelayanan" backTo="/owner" />

      <main className="flex-1 px-4 py-5 space-y-4 overflow-y-auto">
        {isError && (
          <ErrorBanner
            message={getApiErrorMessage(
              error,
              'Gagal memuat riwayat layanan.',
            )}
            onRetry={() => void refetch()}
          />
        )}

        {isLoading ? (
          <ListSkeleton count={3} />
        ) : completedSchedules.length === 0 ? (
          <EmptyStateCard
            icon={<ClipboardCheck className="w-5 h-5" />}
            title="Belum ada riwayat layanan yang selesai"
            description="Riwayat seluruh sesi konseling dan terapi yang telah selesai akan tampil di sini."
          />
        ) : (
          completedSchedules.map((sched) => (
            <article
              key={sched.id}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
            >
              <h2 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wide">
                KLIEN {sched.client.kodeKlien}: {sched.client.nama}
              </h2>

              <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-700/70 text-[11px] text-slate-500 dark:text-slate-400">
                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-400">Psikolog/Terapis</span>
                  <span className="font-medium text-slate-700 dark:text-slate-200 text-right">
                    {sched.profession.nama}
                  </span>
                </div>

                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-400">Layanan &amp; Ruang</span>
                  <span className="font-medium text-slate-700 dark:text-slate-200 text-right">
                    {sched.service.namaLayanan} • {sched.room.namaRuangan}
                  </span>
                </div>

                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-400">Waktu Sesi</span>
                  <span className="font-medium text-slate-700 dark:text-slate-200 text-right">
                    {formatIndonesianFullDate(sched.tanggal)} (
                    {formatTimeRangeWIB(sched.waktuMulai, sched.waktuSelesai)})
                  </span>
                </div>
              </div>

              <div className="mt-3 w-full py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 text-[11px] font-extrabold tracking-wider text-center uppercase">
                STATUS: SELESAI
              </div>
            </article>
          ))
        )}
      </main>
    </MobileShell>
  )
}
