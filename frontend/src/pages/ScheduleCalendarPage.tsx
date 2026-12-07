import { ArrowRight, CalendarX2, Lock, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CalendarRangeCard } from '../components/CalendarRangeCard'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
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

interface ScheduleNavState {
  selectedDate?: string
}

export function ScheduleCalendarPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const initialDate =
    (location.state as ScheduleNavState | null)?.selectedDate ?? null
  const { schedules, isSchedulesLoading, schedulesError, refetchSchedules } =
    useScheduling()

  const [initialYear, initialMonth] = (initialDate ?? todayInJakarta())
    .split('-')
    .map(Number)
  const [monthIndex, setMonthIndex] = useState(initialMonth - 1)
  const [year, setYear] = useState(initialYear)
  const [rangeStart, setRangeStart] = useState<string | null>(initialDate)
  const [rangeEnd, setRangeEnd] = useState<string | null>(null)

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

  const pendingSchedules = useMemo(
    () => schedules.filter((s) => !s.status),
    [schedules],
  )

  const highlightedDates = useMemo(
    () => new Set(pendingSchedules.map((s) => s.tanggal)),
    [pendingSchedules],
  )

  const filteredSchedules = useMemo(() => {
    if (!rangeStart) return pendingSchedules
    const end = rangeEnd ?? rangeStart
    return pendingSchedules.filter(
      (s) => s.tanggal >= rangeStart && s.tanggal <= end,
    )
  }, [pendingSchedules, rangeStart, rangeEnd])

  const rangeLabel = useMemo(() => {
    if (!rangeStart) return 'Semua Jadwal Aktif'
    if (!rangeEnd || rangeEnd === rangeStart) {
      return formatShortDate(rangeStart, true)
    }
    return `${formatShortDate(rangeStart, false)} - ${formatShortDate(rangeEnd, true)}`
  }, [rangeStart, rangeEnd])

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
                rangeStart
                  ? 'Tidak ada jadwal pada rentang tanggal ini'
                  : 'Belum ada jadwal aktif'
              }
              description="Jadwal baru dapat dibuat mulai besok. Hari-H tidak dapat dijadwalkan."
              actionLabel="+ Buat Jadwal Baru"
              onAction={() => navigate('/schedule/new')}
            />
          ) : (
            filteredSchedules.map((sched) => {
              const locked = isScheduleLocked(sched.tanggal)
              return (
                <article
                  key={sched.id}
                  className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wide">
                      KLIEN {sched.client.kodeKlien}: {sched.client.nama}
                    </h3>
                    {locked && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                        Hari-H
                      </span>
                    )}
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

                  <button
                    type="button"
                    onClick={() => navigate(`/schedule/${sched.id}/edit`)}
                    className="mt-3.5 w-full h-9 rounded-lg bg-[#EEF4FF] dark:bg-blue-950/60 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 text-[#1D74F5] dark:text-blue-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    {locked ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {locked ? 'Perbarui Status Sesi' : 'Kelola Jadwal Layanan'}
                    </span>
                  </button>
                </article>
              )
            })
          )}
        </div>
      </main>
    </MobileShell>
  )
}
