import { Bot, FileClock, User } from 'lucide-react'
import { MobileHeader } from '../../components/MobileHeader'
import { MobileShell } from '../../components/MobileShell'
import {
  normalizeScheduleStatus,
  SCHEDULE_STATUS_META,
} from '../../constants/scheduleStatus'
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

function formatChangeTimestamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date) + ' WIB'
}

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
  const parsedStatus =
    parsed?.status !== undefined
      ? SCHEDULE_STATUS_META[normalizeScheduleStatus(parsed.status)].label
      : null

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
          {parsedStatus && <p>Status : {parsedStatus}</p>}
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
  const normalized = normalizeScheduleStatus(status)
  const meta = SCHEDULE_STATUS_META[normalized]
  return {
    label: `STATUS: ${meta.label.toUpperCase()}`,
    className: meta.barClassName,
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
            description="Setiap pembaruan, perubahan status, atau pembatalan jadwal layanan akan tercatat di sini lengkap dengan data sebelum dan sesudah."
          />
        ) : (
          logs.map((log) => {
            const statusBar = getStatusBarStyle(log.scheduleStatus)
            const afterSnap = parseScheduleSnapshot(log.dataSesudah)
            const source = log.source ?? afterSnap?.source
            const isSystem =
              log.actorType === 'SYSTEM' ||
              afterSnap?.actorType === 'SYSTEM' ||
              source === 'SYSTEM_AUTO_COMPLETE' ||
              (log.changedBy === null && log.userId === null)
            const reason =
              log.reason ??
              afterSnap?.reason ??
              (isSystem
                ? 'Status otomatis berubah menjadi Selesai setelah melewati masa tenggang'
                : undefined)
            const actorRoleLabel =
              log.changedBy?.role ?? afterSnap?.actorRole ?? 'ADMIN'
            const actorLabel = isSystem
              ? 'Sistem (Auto-Complete)'
              : `${log.changedBy?.nama ?? (log.userId !== null ? `User #${log.userId}` : 'Admin')}${log.changedBy?.role ? ` (${log.changedBy.role})` : ''}`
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
                      <p className="flex items-center gap-1 flex-wrap">
                        <span>Diubah oleh :</span>
                        <span
                          className={
                            isSystem
                              ? 'font-semibold text-violet-700 dark:text-violet-300'
                              : 'font-semibold text-slate-700 dark:text-slate-200'
                          }
                        >
                          {actorLabel}
                        </span>
                      </p>
                      <p>Waktu : {formatChangeTimestamp(log.waktuPerubahan)}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                      {log.aktivitas}
                    </span>
                    {isSystem ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 ring-1 ring-violet-200/80 dark:ring-violet-800/70">
                        <Bot className="w-3 h-3" />
                        <span>OTOMATIS • SISTEM</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-200/80 dark:ring-indigo-800/70">
                        <User className="w-3 h-3" />
                        <span>
                          {source === 'MANUAL'
                            ? `MANUAL • ${actorRoleLabel}`
                            : actorRoleLabel}
                        </span>
                      </span>
                    )}
                  </div>
                </div>

                {reason && (
                  <div className="rounded-xl px-3 py-2 bg-violet-50/70 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/50 text-[11px] text-violet-800 dark:text-violet-200">
                    <span className="font-semibold">Keterangan:</span> {reason}
                  </div>
                )}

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
