import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  RefreshCw,
  RotateCcw,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAuth } from '../context/authStore'
import {
  useHistoryProfessionsQuery,
  useScheduleHistoryQuery,
} from '../hooks/useSchedules'
import { getApiErrorMessage } from '../services/apiClient'
import {
  formatIndonesianFullDate,
  formatTimeRangeWIB,
  KEAHLIAN_LABELS,
  PROFESI_LABELS,
  todayInJakarta,
} from '../services/schedulingService'
import type {
  Keahlian,
  Profesi,
  ScheduleHistoryQueryParams,
  ScheduleWithRelations,
  SessionHistoryStatus,
} from '../types/scheduling'
import { MobileHeader } from './MobileHeader'
import { MobileShell } from './MobileShell'
import {
  getAllowedNextStatuses,
  SCHEDULE_STATUS_META,
} from '../constants/scheduleStatus'
import {
  ScheduleStatusBadge,
  UpdateScheduleStatusModal,
} from './ScheduleStatusControls'
import { EmptyStateCard, ErrorBanner, ListSkeleton } from './StateCards'

const PAGE_SIZE = 10

type StatusFilter = 'ALL' | SessionHistoryStatus

interface SessionHistoryViewProps {
  backTo: string
  showStaffFilter: boolean
  title?: string
}

const HISTORY_STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Semua' },
  { value: 'SCHEDULED', label: 'Terjadwal' },
  { value: 'COMPLETED', label: 'Selesai' },
  { value: 'CANCELLED', label: 'Dibatalkan' },
  { value: 'NO_SHOW', label: 'Tidak Hadir' },
]

function subtractDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10)
}

function monthStartIso(isoDate: string): string {
  return `${isoDate.slice(0, 8)}01`
}

export function SessionHistoryView({
  backTo,
  showStaffFilter,
  title = 'Riwayat Pelayanan',
}: SessionHistoryViewProps) {
  const { user } = useAuth()
  const { data: professions = [] } = useHistoryProfessionsQuery(showStaffFilter)
  const today = useMemo(() => todayInJakarta(), [])

  const [selectedStaffId, setSelectedStaffId] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [statusTarget, setStatusTarget] =
    useState<ScheduleWithRelations | null>(null)
  const [notice, setNotice] = useState('')

  const queryParams = useMemo<ScheduleHistoryQueryParams>(() => {
    const params: ScheduleHistoryQueryParams = {
      page,
      limit: PAGE_SIZE,
    }
    if (showStaffFilter && selectedStaffId) {
      params.staffId = Number(selectedStaffId)
    }
    if (statusFilter !== 'ALL') {
      params.status = statusFilter
    }
    if (fromDate) {
      params.from = fromDate
    }
    if (toDate && (!fromDate || toDate >= fromDate)) {
      params.to = toDate
    }
    return params
  }, [showStaffFilter, selectedStaffId, statusFilter, fromDate, toDate, page])

  const { data, isPending, isFetching, isError, error, refetch } =
    useScheduleHistoryQuery(queryParams)

  const items = data?.items ?? []
  const meta = data?.meta ?? { page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 }

  const activePreset = useMemo(() => {
    if (!fromDate && !toDate) return 'all'
    if (fromDate === subtractDaysIso(today, 6) && toDate === today) return '7d'
    if (fromDate === subtractDaysIso(today, 29) && toDate === today) return '30d'
    if (fromDate === monthStartIso(today) && toDate === today) return 'month'
    return 'custom'
  }, [fromDate, toDate, today])

  const hasCustomFilter =
    (showStaffFilter && selectedStaffId !== '') ||
    statusFilter !== 'ALL' ||
    fromDate !== '' ||
    toDate !== ''

  const handleResetFilters = () => {
    setSelectedStaffId('')
    setStatusFilter('ALL')
    setFromDate('')
    setToDate('')
    setPage(1)
  }

  const applyDatePreset = (from: string, to: string) => {
    setFromDate(from)
    setToDate(to)
    setPage(1)
  }

  return (
    <MobileShell>
      <MobileHeader title={title} backTo={backTo} />

      <main className="flex-1 px-4 py-4 space-y-4 overflow-y-auto">
        {isError && (
          <ErrorBanner
            message={getApiErrorMessage(
              error,
              'Gagal memuat riwayat pelayanan.',
            )}
            onRetry={() => void refetch()}
          />
        )}

        {notice && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* Filter Controls */}
        <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-slate-900 dark:text-white">
              Filter Riwayat Pelayanan
            </h2>
            {hasCustomFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D74F5] dark:text-blue-400 hover:underline"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Filter Staff (Admin & Owner only) */}
          {showStaffFilter && (
            <div>
              <label
                htmlFor="history-staff-filter"
                className="block text-[11px] font-medium text-slate-400 mb-1"
              >
                Pilih Psikolog / Terapis
              </label>
              <select
                id="history-staff-filter"
                value={selectedStaffId}
                onChange={(e) => {
                  setSelectedStaffId(e.target.value)
                  setPage(1)
                }}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
              >
                <option value="">Semua Psikolog &amp; Terapis</option>
                {professions.map((prof) => (
                  <option key={prof.id} value={prof.id}>
                    {prof.nama} ({PROFESI_LABELS[prof.jenisProfesi]})
                    {prof.isActive === false ? ' • Nonaktif' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Filter Status Sesi */}
          <div>
            <p className="text-[11px] font-medium text-slate-400 mb-1.5">
              Status Sesi
            </p>
            <div className="flex flex-wrap gap-1.5">
              {HISTORY_STATUS_FILTERS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setStatusFilter(opt.value)
                    setPage(1)
                  }}
                  className={`px-2.5 h-8 rounded-lg text-[11px] font-semibold transition ${
                    statusFilter === opt.value
                      ? 'bg-[#1D74F5] text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Preset Rentang Tanggal Lampau */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'Semua Waktu', from: '', to: '' },
                {
                  id: '7d',
                  label: '7 Hari Terakhir',
                  from: subtractDaysIso(today, 6),
                  to: today,
                },
                {
                  id: '30d',
                  label: '30 Hari Terakhir',
                  from: subtractDaysIso(today, 29),
                  to: today,
                },
                {
                  id: 'month',
                  label: 'Bulan Ini',
                  from: monthStartIso(today),
                  to: today,
                },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyDatePreset(preset.from, preset.to)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                  activePreset === preset.id
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-[#1D74F5] dark:text-blue-300 ring-1 ring-[#1D74F5]/30'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Input Rentang Tanggal */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <input
              type="date"
              value={fromDate}
              max={today}
              onChange={(e) => {
                const next = e.target.value
                setFromDate(next)
                if (next && toDate && next > toDate) {
                  setToDate(next)
                }
                setPage(1)
              }}
              aria-label="Dari tanggal"
              className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
            />
            <span className="text-xs font-semibold text-slate-400">s/d</span>
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              max={today}
              onChange={(e) => {
                setToDate(e.target.value)
                setPage(1)
              }}
              aria-label="Sampai tanggal"
              className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
            />
          </div>
        </section>

        {/* Summary Bar */}
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold text-slate-900 dark:text-white">
            Daftar Sesi Lampau
          </h2>
          <span className="text-[11px] font-medium text-slate-400">
            {meta.total} sesi
            {meta.totalPages > 1 ? ` • Hal. ${meta.page}/${meta.totalPages}` : ''}
          </span>
        </div>

        {/* History List (Read-Only) */}
        <section
          className={`space-y-3 pb-4 transition-opacity ${
            isFetching && !isPending ? 'opacity-70' : 'opacity-100'
          }`}
        >
          {isPending ? (
            <ListSkeleton count={3} />
          ) : items.length === 0 ? (
            <EmptyStateCard
              icon={<ClipboardCheck className="w-5 h-5" />}
              title="Belum ada riwayat pelayanan"
              description={
                hasCustomFilter
                  ? 'Tidak ada riwayat sesi lampau yang cocok dengan filter yang dipilih.'
                  : showStaffFilter
                    ? 'Seluruh sesi pelayanan yang waktunya sudah berlalu akan tampil di sini.'
                    : 'Riwayat sesi pelayanan Anda yang waktunya sudah berlalu akan tampil di sini.'
              }
              actionLabel={hasCustomFilter ? 'Reset Filter' : undefined}
              onAction={hasCustomFilter ? handleResetFilters : undefined}
            />
          ) : (
            items.map((sched) => {
              const allowedNext = getAllowedNextStatuses(
                sched.status,
                user?.role,
              )
              const jenisProfesi = sched.profession.jenisProfesi as
                | Profesi
                | undefined
              const bidangKeahlian = sched.profession.bidangKeahlian as
                | Keahlian
                | null
                | undefined

              return (
                <article
                  key={sched.id}
                  className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wide leading-snug">
                      KLIEN {sched.client.kodeKlien}: {sched.client.nama}
                    </h3>
                    <ScheduleStatusBadge
                      status={sched.sessionStatus}
                      uppercase
                    />
                  </div>

                  <div className="mt-2.5 divide-y divide-slate-100 dark:divide-slate-700/70 text-[11px] text-slate-500 dark:text-slate-400">
                    {showStaffFilter && (
                      <div className="py-2 flex items-start justify-between gap-2">
                        <span className="text-slate-400 shrink-0">
                          Psikolog/Terapis
                        </span>
                        <div className="text-right">
                          <p className="font-semibold text-slate-700 dark:text-slate-200">
                            {sched.profession.nama}
                          </p>
                          {jenisProfesi && (
                            <p className="text-[10px] text-[#1D74F5] dark:text-blue-400 font-medium">
                              {PROFESI_LABELS[jenisProfesi] ?? jenisProfesi}
                              {bidangKeahlian
                                ? ` • ${KEAHLIAN_LABELS[bidangKeahlian] ?? bidangKeahlian}`
                                : ''}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {!showStaffFilter && bidangKeahlian && (
                      <div className="py-2 flex items-center justify-between gap-2">
                        <span className="text-slate-400 shrink-0">
                          Bidang Keahlian
                        </span>
                        <span className="font-medium text-slate-700 dark:text-slate-200 text-right">
                          {KEAHLIAN_LABELS[bidangKeahlian] ?? bidangKeahlian}
                        </span>
                      </div>
                    )}

                    <div className="py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-400 shrink-0">
                        Layanan &amp; Ruang
                      </span>
                      <span className="font-medium text-slate-700 dark:text-slate-200 text-right">
                        {sched.service.namaLayanan} • {sched.room.namaRuangan}
                      </span>
                    </div>

                    <div className="py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-400 shrink-0">Waktu Sesi</span>
                      <span className="font-medium text-slate-700 dark:text-slate-200 text-right">
                        {formatIndonesianFullDate(sched.tanggal)} (
                        {formatTimeRangeWIB(sched.waktuMulai, sched.waktuSelesai)})
                      </span>
                    </div>
                  </div>

                  {allowedNext.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setNotice('')
                        setStatusTarget(sched)
                      }}
                      className="mt-3 w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>
                        {sched.status === 'COMPLETED'
                          ? 'Koreksi Status Sesi'
                          : 'Perbarui Status Sesi'}
                      </span>
                    </button>
                  )}
                </article>
              )
            })
          )}

          {/* Pagination Controls */}
          {meta.totalPages > 1 && (
            <nav
              aria-label="Navigasi halaman riwayat"
              className="pt-2 flex items-center justify-between gap-2"
            >
              <button
                type="button"
                disabled={meta.page <= 1 || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 h-9 px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed transition"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>

              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Halaman {meta.page} dari {meta.totalPages}
              </span>

              <button
                type="button"
                disabled={meta.page >= meta.totalPages || isFetching}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                className="inline-flex items-center gap-1 h-9 px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed transition"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </nav>
          )}
        </section>
      </main>

      <UpdateScheduleStatusModal
        schedule={statusTarget}
        role={user?.role}
        onClose={() => setStatusTarget(null)}
        onSuccess={(updated) => {
          setNotice(
            `Status riwayat sesi Klien ${updated.client.nama} diperbarui menjadi ${SCHEDULE_STATUS_META[updated.status].label}.`,
          )
        }}
      />
    </MobileShell>
  )
}
