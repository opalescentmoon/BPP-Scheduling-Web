import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import { useScheduling } from '../context/schedulingStore'
import {
  formatIndonesianFullDate,
  formatShortDate,
  formatTimeRangeWIB,
} from '../services/schedulingService'

const MONTH_OPTIONS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

const YEAR_OPTIONS = [2026, 2027, 2028]
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

interface CalendarCell {
  iso: string
  day: number
  inCurrentMonth: boolean
}

function buildCalendarGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstDayOfWeek = new Date(year, monthIndex, 1).getDay()
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const prevMonthDays = new Date(year, monthIndex, 0).getDate()

  const cells: CalendarCell[] = []

  // Leading days from previous month
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const day = prevMonthDays - i
    const prevDate = new Date(year, monthIndex - 1, day)
    cells.push({
      iso: formatIso(prevDate),
      day,
      inCurrentMonth: false,
    })
  }

  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    const currDate = new Date(year, monthIndex, d)
    cells.push({
      iso: formatIso(currDate),
      day: d,
      inCurrentMonth: true,
    })
  }

  // Trailing days to complete weeks
  const remainder = cells.length % 7
  const trailingCount = remainder === 0 ? 0 : 7 - remainder
  for (let t = 1; t <= trailingCount; t++) {
    const nextDate = new Date(year, monthIndex + 1, t)
    cells.push({
      iso: formatIso(nextDate),
      day: t,
      inCurrentMonth: false,
    })
  }

  return cells
}

function formatIso(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function ScheduleCalendarPage() {
  const navigate = useNavigate()
  const { schedules } = useScheduling()

  // Default to Jan 2027 with 9 Jan - 13 Jan 2027 selected as in PDF design
  const [monthIndex, setMonthIndex] = useState(0)
  const [year, setYear] = useState(2027)
  const [rangeStart, setRangeStart] = useState<string | null>('2027-01-09')
  const [rangeEnd, setRangeEnd] = useState<string | null>('2027-01-13')

  const cells = useMemo(
    () => buildCalendarGrid(year, monthIndex),
    [year, monthIndex],
  )

  const handlePrevMonth = () => {
    if (monthIndex === 0) {
      setMonthIndex(11)
      setYear((y) => y - 1)
    } else {
      setMonthIndex((m) => m - 1)
    }
  }

  const handleNextMonth = () => {
    if (monthIndex === 11) {
      setMonthIndex(0)
      setYear((y) => y + 1)
    } else {
      setMonthIndex((m) => m + 1)
    }
  }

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
        {/* Calendar Card */}
        <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
          {/* Month / Year Navigation */}
          <div className="flex items-center justify-between mb-3 px-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Bulan sebelumnya"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2">
              <select
                value={monthIndex}
                onChange={(e) => setMonthIndex(Number(e.target.value))}
                aria-label="Pilih bulan"
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none"
              >
                {MONTH_OPTIONS.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                aria-label="Pilih tahun"
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none"
              >
                {YEAR_OPTIONS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Bulan berikutnya"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 text-center mb-1">
            {WEEKDAYS.map((day) => (
              <span
                key={day}
                className="text-[11px] font-medium text-slate-400 py-1"
              >
                {day}
              </span>
            ))}
          </div>

          {/* Dates Grid */}
          <div className="grid grid-cols-7 gap-y-1 text-center">
            {cells.map((cell) => {
              const effEnd = rangeEnd ?? rangeStart
              const isStart = rangeStart === cell.iso
              const isEnd = effEnd === cell.iso
              const inRange =
                Boolean(rangeStart && effEnd) &&
                cell.iso >= (rangeStart ?? '') &&
                cell.iso <= (effEnd ?? '')
              const isEndpoint = isStart || isEnd

              return (
                <div
                  key={cell.iso}
                  className={`relative h-8 flex items-center justify-center ${
                    inRange && !isEndpoint
                      ? 'bg-slate-100 dark:bg-slate-700/60'
                      : ''
                  } ${
                    isStart && rangeEnd && rangeEnd !== rangeStart
                      ? 'rounded-l-lg bg-slate-100 dark:bg-slate-700/60'
                      : ''
                  } ${
                    isEnd && rangeStart && rangeEnd && rangeEnd !== rangeStart
                      ? 'rounded-r-lg bg-slate-100 dark:bg-slate-700/60'
                      : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleDayClick(cell.iso)}
                    className={`w-8 h-8 rounded-lg text-xs font-medium flex items-center justify-center transition ${
                      isEndpoint
                        ? 'bg-slate-900 dark:bg-[#1D74F5] text-white font-bold shadow-xs'
                        : cell.inCurrentMonth
                          ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                          : 'text-slate-300 dark:text-slate-600'
                    }`}
                  >
                    {cell.day}
                  </button>
                </div>
              )
            })}
          </div>
        </section>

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

        {/* Filtered Schedule Cards */}
        <div className="space-y-3 pb-4">
          {filteredSchedules.length === 0 ? (
            <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-6 text-center border border-slate-100 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Tidak ada jadwal pada rentang tanggal ini
              </p>
              <button
                type="button"
                onClick={() => navigate('/schedule/new')}
                className="mt-3 px-4 py-2 rounded-lg bg-[#1D74F5] text-white text-xs font-semibold"
              >
                + Buat Jadwal Baru
              </button>
            </div>
          ) : (
            filteredSchedules.map((sched) => (
              <article
                key={sched.id}
                className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
              >
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wide">
                  KLIEN {sched.client.kodeKlien}: {sched.client.nama}
                </h3>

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

                <button
                  type="button"
                  onClick={() => navigate(`/schedule/${sched.id}/edit`)}
                  className="mt-3.5 w-full h-9 rounded-lg bg-[#EEF4FF] dark:bg-blue-950/60 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 text-[#1D74F5] dark:text-blue-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>Kelola Jadwal Layanan</span>
                </button>
              </article>
            ))
          )}
        </div>
      </main>
    </MobileShell>
  )
}
