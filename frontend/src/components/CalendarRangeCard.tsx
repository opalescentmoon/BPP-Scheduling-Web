import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo } from 'react'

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
  isSunday: boolean
}

function formatIso(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function buildCalendarGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstDayOfWeek = new Date(year, monthIndex, 1).getDay()
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const prevMonthDays = new Date(year, monthIndex, 0).getDate()

  const cells: CalendarCell[] = []

  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const day = prevMonthDays - i
    const prevDate = new Date(year, monthIndex - 1, day)
    cells.push({
      iso: formatIso(prevDate),
      day,
      inCurrentMonth: false,
      isSunday: prevDate.getDay() === 0,
    })
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const currDate = new Date(year, monthIndex, d)
    cells.push({
      iso: formatIso(currDate),
      day: d,
      inCurrentMonth: true,
      isSunday: currDate.getDay() === 0,
    })
  }

  const remainder = cells.length % 7
  const trailingCount = remainder === 0 ? 0 : 7 - remainder
  for (let t = 1; t <= trailingCount; t++) {
    const nextDate = new Date(year, monthIndex + 1, t)
    cells.push({
      iso: formatIso(nextDate),
      day: t,
      inCurrentMonth: false,
      isSunday: nextDate.getDay() === 0,
    })
  }

  return cells
}

interface CalendarRangeCardProps {
  monthIndex: number
  year: number
  onMonthChange: (monthIndex: number) => void
  onYearChange: (year: number) => void
  rangeStart?: string | null
  rangeEnd?: string | null
  onDaySelect?: (iso: string) => void
  highlightedDates?: Set<string>
  compact?: boolean
  disableSundays?: boolean
}

export function CalendarRangeCard({
  monthIndex,
  year,
  onMonthChange,
  onYearChange,
  rangeStart = null,
  rangeEnd = null,
  onDaySelect,
  highlightedDates,
  compact = false,
  disableSundays = false,
}: CalendarRangeCardProps) {
  const cells = useMemo(
    () => buildCalendarGrid(year, monthIndex),
    [year, monthIndex],
  )

  const handlePrevMonth = () => {
    if (monthIndex === 0) {
      onMonthChange(11)
      onYearChange(year - 1)
    } else {
      onMonthChange(monthIndex - 1)
    }
  }

  const handleNextMonth = () => {
    if (monthIndex === 11) {
      onMonthChange(0)
      onYearChange(year + 1)
    } else {
      onMonthChange(monthIndex + 1)
    }
  }

  const effEnd = rangeEnd ?? rangeStart

  return (
    <div
      className={`bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-[0_2px_12px_rgba(15,23,42,0.04)] ${
        compact ? 'p-3.5' : 'p-4'
      }`}
    >
      {/* Month / Year Navigation */}
      <div className="flex items-center justify-between mb-3 px-1">
        <button
          type="button"
          onClick={handlePrevMonth}
          aria-label="Bulan sebelumnya"
          className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {compact ? (
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
            {MONTH_OPTIONS[monthIndex]} {year}
          </span>
        ) : (
          <div className="flex items-center gap-2">
            <select
              value={monthIndex}
              onChange={(e) => onMonthChange(Number(e.target.value))}
              aria-label="Pilih bulan"
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
            >
              {MONTH_OPTIONS.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={year}
              onChange={(e) => onYearChange(Number(e.target.value))}
              aria-label="Pilih tahun"
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
            >
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        )}

        <button
          type="button"
          onClick={handleNextMonth}
          aria-label="Bulan berikutnya"
          className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 text-center mb-1">
        {WEEKDAYS.map((day, idx) => (
          <span
            key={day}
            className={`text-[11px] font-medium py-1 ${
              disableSundays && idx === 0
                ? 'text-slate-300 dark:text-slate-600'
                : 'text-slate-400'
            }`}
          >
            {day}
          </span>
        ))}
      </div>

      {/* Dates Grid */}
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {cells.map((cell) => {
          const isStart = rangeStart === cell.iso
          const isEnd = effEnd === cell.iso
          const inRange =
            Boolean(rangeStart && effEnd) &&
            cell.iso >= (rangeStart ?? '') &&
            cell.iso <= (effEnd ?? '')
          const isEndpoint = isStart || isEnd
          const hasEvent = highlightedDates?.has(cell.iso) ?? false
          const isDisabled = disableSundays && cell.isSunday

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
                disabled={isDisabled}
                title={
                  isDisabled
                    ? 'Hari Minggu di luar hari operasional biro'
                    : undefined
                }
                onClick={() => {
                  if (!isDisabled) onDaySelect?.(cell.iso)
                }}
                className={`relative w-8 h-8 rounded-lg text-xs font-medium flex items-center justify-center transition ${
                  isEndpoint
                    ? 'bg-slate-900 dark:bg-[#1D74F5] text-white font-bold shadow-xs'
                    : isDisabled
                      ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-60'
                      : hasEvent && compact
                        ? 'bg-[#EEF4FF] dark:bg-blue-950/70 text-[#1D74F5] dark:text-blue-300 font-bold'
                        : cell.inCurrentMonth
                          ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                          : 'text-slate-300 dark:text-slate-600'
                }`}
              >
                <span>{cell.day}</span>
                {hasEvent && !isEndpoint && (
                  <span className="absolute bottom-1 w-1 h-1 rounded-full bg-[#1D74F5] dark:bg-blue-400" />
                )}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
