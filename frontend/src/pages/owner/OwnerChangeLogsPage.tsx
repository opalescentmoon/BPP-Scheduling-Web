import { FileClock } from 'lucide-react'
import { MobileHeader } from '../../components/MobileHeader'
import { MobileShell } from '../../components/MobileShell'
import {
  EmptyStateCard,
  ErrorBanner,
  ListSkeleton,
} from '../../components/StateCards'
import { useOwnerChangeLogsState } from '../../hooks/useDashboardData'
import { getApiErrorMessage } from '../../services/apiClient'
import {
  formatIndonesianFullDate,
  formatTimeRangeWIB,
} from '../../services/schedulingService'
import { parseScheduleSnapshot } from '../../services/userService'
import type { ScheduleChangeSnapshot, ScheduleLog } from '../../types/scheduling'

function SnapshotBlock({
  label,
  raw,
  accent,
}: {
  label: string
  raw: string | ScheduleChangeSnapshot
  accent: 'before' | 'after'
}) {
  const parsed = parseScheduleSnapshot(raw)

  return (
    <div
      className={`rounded-xl p-3 border text-[11px] space-y-0.5 ${
        accent === 'before'
          ? 'bg-slate-50/80 dark:bg-slate-900/50 border-slate-100 dark:border-slate-700/70'
          : 'bg-blue-50/50 dark:bg-blue-950/30 border-blue-100/80 dark:border-blue-900/50'
      }`}
    >
      <p
        className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${
          accent === 'before'
            ? 'text-slate-500 dark:text-slate-400'
            : 'text-[#1D74F5] dark:text-blue-400'
        }`}
      >
        {label}
      </p>
      {parsed ? (
        <div className="text-slate-600 dark:text-slate-300 space-y-0.5">
          <p>Hari/Tanggal : {formatIndonesianFullDate(parsed.tanggal)}</p>
          <p>Jam : {formatTimeRangeWIB(parsed.waktuMulai, parsed.waktuSelesai)}</p>
          <p>Ruangan : {parsed.ruangan}</p>
        </div>
      ) : (
        <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line">
          {typeof raw === 'string' && raw.trim() ? raw : '-'}
        </p>
      )}
    </div>
  )
}

function getStatusBarStyle(status: ScheduleLog['scheduleStatus']) {
  if (status === 'DIBATALKAN') {
    return {
      label: 'STATUS: DIBATALKAN',
      className:
        'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400',
    }
  }
  if (status === 'BELUM_SELESAI') {
    return {
      label: 'STATUS: BELUM SELESAI',
      className:
        'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
    }
  }
  return {
    label: 'STATUS: SELESAI',
    className:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
  }
}

export function OwnerChangeLogsPage() {
  const { logs, isLoading, isError, error, refetch } =
    useOwnerChangeLogsState()

  return (
    <MobileShell>
      <MobileHeader title="Riwayat Perubahan Jadwal" backTo="/owner" />

      <main className="flex-1 px-4 py-5 space-y-4 overflow-y-auto">
        {isError && (
          <ErrorBanner
            message={getApiErrorMessage(
              error,
              'Gagal memuat riwayat perubahan jadwal.',
            )}
            onRetry={() => void refetch()}
          />
        )}

        {isLoading ? (
          <ListSkeleton count={3} />
        ) : logs.length === 0 ? (
          <EmptyStateCard
            icon={<FileClock className="w-5 h-5" />}
            title="Belum ada riwayat perubahan jadwal"
            description="Setiap pembaruan atau pembatalan jadwal layanan akan tercatat di sini lengkap dengan data sebelum dan sesudah."
          />
        ) : (
          logs.map((log) => {
            const statusBar = getStatusBarStyle(log.scheduleStatus)
            const clientLabel = log.client
              ? `KLIEN ${log.client.kodeKlien}: ${log.client.nama}`
              : `JADWAL #${log.scheduleId}`

            return (
              <article
                key={log.id}
                className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wide">
                      {clientLabel}
                    </h2>
                    <div className="mt-1 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {log.profession && (
                        <p>Dengan : {log.profession.nama}</p>
                      )}
                      <p>
                        Diubah oleh : {log.changedBy?.nama ?? `User #${log.userId}`}
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                    {log.aktivitas}
                  </span>
                </div>

                <div className="space-y-2">
                  <SnapshotBlock
                    label="Data Sebelum"
                    raw={log.dataSebelum}
                    accent="before"
                  />
                  <SnapshotBlock
                    label="Data Sesudah"
                    raw={log.dataSesudah}
                    accent="after"
                  />
                </div>

                <div
                  className={`w-full py-2 rounded-lg text-[11px] font-extrabold tracking-wider text-center uppercase ${statusBar.className}`}
                >
                  {statusBar.label}
                </div>
              </article>
            )
          })
        )}
      </main>
    </MobileShell>
  )
}
