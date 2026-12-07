import { CalendarX2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { CalendarRangeCard } from '../../components/CalendarRangeCard'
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
  formatShortDate,
  formatTimeRangeWIB,
} from '../../services/schedulingService'

interface ScheduleNavState {
  selectedDate?: string
}

export function OwnerScheduleCalendarPage() {
  const location = useLocation()
  const initialDate =
    (location.state as ScheduleNavState | null)?.selectedDate ?? null

  const { schedules, isLoading, isError, error, refetch } =
    useRoleSchedulesState()

  const initialParsed = initialDate ? initialDate.split('-').map(Number) : null
  const [monthIndex, setMonthIndex] = useState(() =>
    initialParsed && initialParsed[1]
      ? initialParsed[1] - 1
      : new Date().getMonth(),
  )
  const [year, setYear] = useState(() =>
    initialParsed && initialParsed[0]
      ? initialParsed[0]
      : new Date().getFullYear(),
  )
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

  const highlightedDates = useMemo(
    () => new Set(schedules.map((s) => s.tanggal)),
    [schedules],
  )

  const filteredSchedules = useMemo(() => {
    if (!rangeStart) return schedules
    const end = rangeEnd ?? rangeStart
    return schedules.filter(
      (s) => s.tanggal >= rangeStart && s.tanggal <= end,
    )
  }, [schedules, rangeStart, rangeEnd])

  const rangeLabel = useMemo(() => {
    if (!rangeStart) return 'Semua Jadwal Layanan'
    if (!rangeEnd || rangeEnd === rangeStart) {
      return formatShortDate(rangeStart, true)
    }
    return `${formatShortDate(rangeStart, false)} - ${formatShortDate(rangeEnd, true)}`
  }, [rangeStart, rangeEnd])

  return (
    <MobileShell>
      <MobileHeader
        title="Jadwal Pelayanan"
        backTo="/owner"
        centered={false}
      />

      <main className="flex-1 px-4 py-4 space-y-4 overflow-y-auto">
        {isError && (
          <ErrorBanner
            message={getApiErrorMessage(error, 'Gagal memuat data jadwal.')}
            onRetry={() => void refetch()}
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

        {/* Range Title & Reset */}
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

        {/* Read-Only Clinic Schedule Cards (Owner cannot edit/cancel/create schedules) */}
        <div className="space-y-3 pb-4">
          {isLoading ? (
            <ListSkeleton count={3} />
          ) : filteredSchedules.length === 0 ? (
            <EmptyStateCard
              icon={<CalendarX2 className="w-5 h-5" />}
              title={
                rangeStart
                  ? 'Tidak ada jadwal pada rentang tanggal ini'
                  : 'Belum ada jadwal pelayanan tercatat'
              }
              description="Seluruh jadwal layanan klinik BPP Consultant akan tampil secara otomatis di halaman ini."
            />
          ) : (
            filteredSchedules.map((sched) => (
              <article
                key={sched.id}
                className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wide">
                    KLIEN {sched.client.kodeKlien}: {sched.client.nama}
                  </h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                      sched.status
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                        : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {sched.status ? 'Selesai' : 'Terjadwal'}
                  </span>
                </div>

                <div className="mt-2 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <p>Dengan : {sched.profession.nama}</p>
                  <p>
                    Layanan : {sched.service.namaLayanan} ({sched.room.namaRuangan})
                  </p>
                  <p>
                    Hari/Tanggal : {formatIndonesianFullDate(sched.tanggal)}
                  </p>
                  <p>
                    Jam :{' '}
                    {formatTimeRangeWIB(sched.waktuMulai, sched.waktuSelesai)}
                  </p>
                </div>
              </article>
            ))
          )}
        </div>
      </main>
    </MobileShell>
  )
}
