import {
  ArrowRight,
  CalendarX2,
  CheckCircle2,
  Plus,
  RefreshCw,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CalendarRangeCard } from '../components/CalendarRangeCard'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import {
  ScheduleStatusBadge,
  UpdateScheduleStatusModal,
} from '../components/ScheduleStatusControls'
import {
  getAllowedNextStatuses,
  SCHEDULE_STATUS_META,
} from '../constants/scheduleStatus'
import {
  EmptyStateCard,
  ErrorBanner,
  ListSkeleton,
} from '../components/StateCards'
import { useScheduling } from '../context/schedulingStore'
import { getApiErrorMessage } from '../services/apiClient'
import {
  formatIndonesianFullDate,
  formatShortDate,
  formatTimeRangeWIB,
  isScheduleLocked,
  todayInJakarta,
} from '../services/schedulingService'
import type {
  ScheduleStatus,
  ScheduleWithRelations,
} from '../types/scheduling'

interface ScheduleNavState {
  selectedDate?: string
  notice?: string
}

type StatusFilter = 'ALL' | ScheduleStatus

const STATUS_FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Semua' },
  { value: 'SCHEDULED', label: 'Terjadwal' },
  { value: 'COMPLETED', label: 'Selesai' },
  { value: 'CANCELLED', label: 'Dibatalkan' },
  { value: 'NO_SHOW', label: 'Tidak Hadir' },
]

export function ScheduleCalendarPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const navState = location.state as ScheduleNavState | null
  const initialDate = navState?.selectedDate ?? null
  const {
    currentUser,
    schedules,
    isSchedulesLoading,
    schedulesError,
    refetchSchedules,
  } = useScheduling()

  const [initialYear, initialMonth] = (initialDate ?? todayInJakarta())
    .split('-')
    .map(Number)
  const [monthIndex, setMonthIndex] = useState(initialMonth - 1)
  const [year, setYear] = useState(initialYear)
  const [rangeStart, setRangeStart] = useState<string | null>(initialDate)
  const [rangeEnd, setRangeEnd] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('SCHEDULED')
  const [statusTarget, setStatusTarget] =
    useState<ScheduleWithRelations | null>(null)
  const [notice, setNotice] = useState(navState?.notice ?? '')

  const handleDayClick = (iso: string) => {
    if (!rangeStart || (rangeStart && rangeEnd)) {
      setRangeStart(iso)
      setRangeEnd(null)
      return
    }
    if (iso < rangeStart) {
      setRangeEnd(rangeStart)
      setRangeStart(iso)
    } else {
      setRangeEnd(iso)
    }
  }

  const statusFilteredSchedules = useMemo(
    () =>
      statusFilter === 'ALL'
        ? schedules
        : schedules.filter((s) => s.status === statusFilter),
    [schedules, statusFilter],
  )

  const highlightedDates = useMemo(
    () => new Set(statusFilteredSchedules.map((s) => s.tanggal)),
    [statusFilteredSchedules],
  )

  const filteredSchedules = useMemo(() => {
    if (!rangeStart) return statusFilteredSchedules
    const end = rangeEnd ?? rangeStart
    return statusFilteredSchedules.filter(
      (s) => s.tanggal >= rangeStart && s.tanggal <= end,
    )
  }, [statusFilteredSchedules, rangeStart, rangeEnd])

  const rangeLabel = useMemo(() => {
    if (!rangeStart) {
      return statusFilter === 'ALL'
        ? 'Semua Jadwal Pelayanan'
        : `Status: ${SCHEDULE_STATUS_META[statusFilter].label}`
    }
    if (!rangeEnd || rangeEnd === rangeStart) {
      return formatShortDate(rangeStart, true)
    }
    return `${formatShortDate(rangeStart, false)} - ${formatShortDate(rangeEnd, true)}`
  }, [rangeStart, rangeEnd, statusFilter])

  return (
    <MobileShell>
      <MobileHeader
        title="Jadwal Pelayanan"
        backTo="/dashboard"
        centered={false}
      />

      <main className="flex-1 px-4 py-4 space-y-4 overflow-y-auto">
        {schedulesError && (
          <ErrorBanner
            message={getApiErrorMessage(
              schedulesError,
              'Gagal memuat data jadwal.',
            )}
            onRetry={refetchSchedules}
          />
        )}

        {notice && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <CalendarRangeCard
          monthIndex={monthIndex}
          year={year}
          onMonthChange={setMonthIndex}
          onYearChange={setYear}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          onDaySelect={handleDayClick}
          highlightedDates={highlightedDates}
        />

        <button
          type="button"
          onClick={() => navigate('/schedule/new')}
          className="w-full h-10 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] active:scale-[0.99] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Buat Jadwal Baru</span>
        </button>

        {/* Filter Status Jadwal */}
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                statusFilter === opt.value
                  ? 'bg-[#1D74F5] text-white shadow-xs'
                  : 'bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold text-slate-900 dark:text-white">
            Menunjukkan: {rangeLabel}
          </h2>
          {rangeStart && (
            <button
              type="button"
              onClick={() => {
                setRangeStart(null)
                setRangeEnd(null)
              }}
              className="text-[11px] font-semibold text-[#1D74F5] hover:underline"
            >
              Tampilkan Semua
            </button>
          )}
        </div>

        <div className="space-y-3 pb-4">
          {isSchedulesLoading ? (
            <ListSkeleton count={3} />
          ) : filteredSchedules.length === 0 ? (
            <EmptyStateCard
              icon={<CalendarX2 className="w-5 h-5" />}
              title={
                rangeStart || statusFilter !== 'ALL'
                  ? 'Tidak ada jadwal yang sesuai filter'
                  : 'Belum ada jadwal pelayanan'
              }
              description="Jadwal baru dapat dibuat mulai besok. Hari-H tidak dapat dijadwalkan."
              actionLabel="+ Buat Jadwal Baru"
              onAction={() => navigate('/schedule/new')}
            />
          ) : (
            filteredSchedules.map((sched) => {
              const locked = isScheduleLocked(sched.tanggal)
              const allowedNext = getAllowedNextStatuses(
                sched.status,
                currentUser?.role,
              )
              const canEditDetails = sched.status === 'SCHEDULED' && !locked

              return (
                <article
                  key={sched.id}
                  className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wide leading-snug">
                      KLIEN {sched.client.kodeKlien}: {sched.client.nama}
                    </h3>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {locked && sched.status === 'SCHEDULED' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                          Hari-H
                        </span>
                      )}
                      <ScheduleStatusBadge status={sched.status} />
                    </div>
                  </div>

                  <div className="mt-2 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <p>Dengan : {sched.profession.nama}</p>
                    <p>
                      Layanan : {sched.service.namaLayanan} (
                      {sched.room.namaRuangan})
                    </p>
                    <p>
                      Hari/Tanggal : {formatIndonesianFullDate(sched.tanggal)}
                    </p>
                    <p>
                      Jam :{' '}
                      {formatTimeRangeWIB(sched.waktuMulai, sched.waktuSelesai)}
                    </p>
                  </div>

                  {(canEditDetails || allowedNext.length > 0) && (
                    <div className="mt-3.5 flex items-center gap-2">
                      {canEditDetails && (
                        <button
                          type="button"
                          onClick={() => navigate(`/schedule/${sched.id}/edit`)}
                          className="flex-1 h-9 rounded-lg bg-[#EEF4FF] dark:bg-blue-950/60 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 text-[#1D74F5] dark:text-blue-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                          <span>Kelola Jadwal</span>
                        </button>
                      )}
                      {allowedNext.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setNotice('')
                            setStatusTarget(sched)
                          }}
                          className={`${
                            canEditDetails ? 'px-3' : 'w-full'
                          } h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>
                            {sched.status === 'COMPLETED'
                              ? 'Koreksi Status'
                              : 'Ubah Status'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              )
            })
          )}
        </div>
      </main>

      <UpdateScheduleStatusModal
        schedule={statusTarget}
        role={currentUser?.role}
        onClose={() => setStatusTarget(null)}
        onSuccess={(updated) => {
          setNotice(
            updated.status === 'CANCELLED'
              ? `Jadwal Klien ${updated.client.nama} berhasil dibatalkan.`
              : `Status jadwal Klien ${updated.client.nama} diperbarui menjadi ${SCHEDULE_STATUS_META[updated.status].label}.`,
          )
        }}
      />
    </MobileShell>
  )
}
