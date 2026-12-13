import { AlertTriangle, CalendarClock, CheckCircle2, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CalendarRangeCard } from '../components/CalendarRangeCard'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import {
  EmptyStateCard,
  ErrorBanner,
  ListSkeleton,
} from '../components/StateCards'
import { getDefaultRouteForRole } from '../context/authStore'
import { useScheduling } from '../context/schedulingStore'
import { useAllAvailabilitiesQuery } from '../hooks/useDashboardData'
import { getApiErrorMessage } from '../services/apiClient'
import {
  formatShortDate,
  formatTimeRangeWIB,
  KEAHLIAN_LABELS,
  PROFESI_LABELS,
  todayInJakarta,
} from '../services/schedulingService'
import { formatDateRangeLabel } from '../services/userService'
import type {
  AllAvailabilitiesQueryParams,
  Availability,
  Keahlian,
  Profesi,
} from '../types/scheduling'

type RoleFilter = 'ALL' | 'PSIKOLOG' | 'TERAPIS'

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

function collectHighlightedDatesInMonth(
  items: Availability[],
  year: number,
  monthIndex: number,
): Set<string> {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const monthStart = `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`
  const monthEnd = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`
  const dates = new Set<string>()

  for (const item of items) {
    const start = item.tanggalMulai ?? item.tanggal
    const end = item.tanggalSelesai ?? start
    if (end < monthStart || start > monthEnd) continue

    const clampedStart = start < monthStart ? monthStart : start
    const clampedEnd = end > monthEnd ? monthEnd : end
    const startDay = Number(clampedStart.slice(8, 10))
    const endDay = Number(clampedEnd.slice(8, 10))
    const prefix = clampedStart.slice(0, 8)
    for (let d = startDay; d <= endDay; d++) {
      dates.add(`${prefix}${String(d).padStart(2, '0')}`)
    }
  }

  return dates
}

export function PsychologistAvailabilityPage() {
  const { currentUser, professions } = useScheduling()
  const today = useMemo(() => todayInJakarta(), [])
  const [initialYear, initialMonth] = today.split('-').map(Number)

  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL')
  const [selectedProfessionId, setSelectedProfessionId] = useState<string>('')
  const [fromDate, setFromDate] = useState<string>(today)
  const [toDate, setToDate] = useState<string>('')
  const [monthIndex, setMonthIndex] = useState(initialMonth - 1)
  const [year, setYear] = useState(initialYear)

  const homePath = currentUser
    ? getDefaultRouteForRole(currentUser.role)
    : '/dashboard'

  const filteredProfessions = useMemo(
    () =>
      roleFilter === 'ALL'
        ? professions
        : professions.filter((p) => p.jenisProfesi === roleFilter),
    [professions, roleFilter],
  )

  const professionById = useMemo(
    () => new Map(professions.map((p) => [p.id, p])),
    [professions],
  )

  const queryParams = useMemo<AllAvailabilitiesQueryParams>(() => {
    const params: AllAvailabilitiesQueryParams = {}
    if (roleFilter !== 'ALL') {
      params.jenisProfesi = roleFilter
    }
    if (selectedProfessionId) {
      params.professionId = Number(selectedProfessionId)
    }
    if (fromDate) {
      params.from = fromDate
    }
    if (toDate && (!fromDate || toDate >= fromDate)) {
      params.to = toDate
    }
    return params
  }, [roleFilter, selectedProfessionId, fromDate, toDate])

  const { availabilities, isLoading, isError, error, refetch } =
    useAllAvailabilitiesQuery(queryParams)

  const highlightedDates = useMemo(
    () => collectHighlightedDatesInMonth(availabilities, year, monthIndex),
    [availabilities, year, monthIndex],
  )

  const handleRoleChange = (nextRole: RoleFilter) => {
    setRoleFilter(nextRole)
    if (selectedProfessionId && nextRole !== 'ALL') {
      const currentProf = professionById.get(Number(selectedProfessionId))
      if (currentProf && currentProf.jenisProfesi !== nextRole) {
        setSelectedProfessionId('')
      }
    }
  }

  const handleDaySelect = (iso: string) => {
    if (!fromDate || (fromDate && toDate)) {
      setFromDate(iso)
      setToDate('')
      return
    }
    if (iso < fromDate) {
      setToDate(fromDate)
      setFromDate(iso)
    } else if (iso === fromDate) {
      setToDate(iso)
    } else {
      setToDate(iso)
    }
  }

  const applyPreset = (from: string, to: string) => {
    setFromDate(from)
    setToDate(to)
    if (from) {
      const [y, m] = from.split('-').map(Number)
      if (y && m) {
        setYear(y)
        setMonthIndex(m - 1)
      }
    }
  }

  const handleResetFilters = () => {
    setRoleFilter('ALL')
    setSelectedProfessionId('')
    applyPreset(today, '')
  }

  const rangeSummaryLabel = useMemo(() => {
    if (!fromDate && !toDate) return 'Semua Tanggal'
    if (fromDate && !toDate) {
      return fromDate === today
        ? 'Hari Ini & Mendatang'
        : `Mulai ${formatShortDate(fromDate, true)}`
    }
    if (!fromDate && toDate) {
      return `Sampai ${formatShortDate(toDate, true)}`
    }
    return formatDateRangeLabel(fromDate, toDate, 'Semua Tanggal')
  }, [fromDate, toDate, today])

  const activePreset = useMemo(() => {
    if (fromDate === today && !toDate) return 'upcoming'
    if (fromDate === today && toDate === today) return 'today'
    if (fromDate === today && toDate === addDaysIso(today, 6)) return '7d'
    if (fromDate === today && toDate === addDaysIso(today, 29)) return '30d'
    if (!fromDate && !toDate) return 'all'
    return 'custom'
  }, [fromDate, toDate, today])

  const hasCustomFilter =
    roleFilter !== 'ALL' ||
    selectedProfessionId !== '' ||
    fromDate !== today ||
    toDate !== ''

  return (
    <MobileShell>
      <MobileHeader title="Ketersediaan Psikolog & Terapis" backTo={homePath} />

      <main className="flex-1 px-4 py-4 space-y-4 overflow-y-auto">
        {isError && (
          <ErrorBanner
            message={getApiErrorMessage(
              error,
              'Gagal memuat jadwal ketersediaan staff.',
            )}
            onRetry={() => void refetch()}
          />
        )}

        {/* Filter Staff & Profesi */}
        <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-slate-900 dark:text-white">
              Filter Staff & Rentang Waktu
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

          {/* Filter Profesi */}
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { value: 'ALL', label: 'Semua' },
                { value: 'PSIKOLOG', label: 'Psikolog' },
                { value: 'TERAPIS', label: 'Terapis' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleRoleChange(opt.value)}
                className={`h-8 rounded-lg text-[11px] font-semibold transition ${
                  roleFilter === opt.value
                    ? 'bg-[#1D74F5] text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Filter Staff Spesifik */}
          <div>
            <label
              htmlFor="availability-staff-filter"
              className="block text-[11px] font-medium text-slate-400 mb-1"
            >
              Pilih Staff Spesifik
            </label>
            <select
              id="availability-staff-filter"
              value={selectedProfessionId}
              onChange={(e) => setSelectedProfessionId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
            >
              <option value="">
                {roleFilter === 'ALL'
                  ? 'Semua Psikolog & Terapis'
                  : `Semua ${PROFESI_LABELS[roleFilter]}`}
              </option>
              {filteredProfessions.map((prof) => (
                <option key={prof.id} value={prof.id}>
                  {prof.nama} ({PROFESI_LABELS[prof.jenisProfesi]})
                </option>
              ))}
            </select>
          </div>

          {/* Preset Rentang Tanggal ke Depan */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'upcoming', label: 'Mendatang', from: today, to: '' },
                { id: 'today', label: 'Hari Ini', from: today, to: today },
                {
                  id: '7d',
                  label: '7 Hari ke Depan',
                  from: today,
                  to: addDaysIso(today, 6),
                },
                {
                  id: '30d',
                  label: '30 Hari ke Depan',
                  from: today,
                  to: addDaysIso(today, 29),
                },
                { id: 'all', label: 'Semua', from: '', to: '' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.from, preset.to)}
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
              onChange={(e) => {
                const next = e.target.value
                setFromDate(next)
                if (next && toDate && next > toDate) {
                  setToDate(next)
                }
                if (next) {
                  const [y, m] = next.split('-').map(Number)
                  if (y && m) {
                    setYear(y)
                    setMonthIndex(m - 1)
                  }
                }
              }}
              aria-label="Dari tanggal"
              className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
            />
            <span className="text-xs font-semibold text-slate-400">s/d</span>
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="Sampai tanggal"
              className="w-full h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
            />
          </div>
        </section>

        {/* Kalender Navigasi Hari/Bulan ke Depan */}
        <CalendarRangeCard
          monthIndex={monthIndex}
          year={year}
          onMonthChange={setMonthIndex}
          onYearChange={setYear}
          rangeStart={fromDate || null}
          rangeEnd={toDate || null}
          onDaySelect={handleDaySelect}
          highlightedDates={highlightedDates}
        />

        {/* Ringkasan Hasil */}
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold text-slate-900 dark:text-white">
            {rangeSummaryLabel}
          </h2>
          <span className="text-[11px] font-medium text-slate-400">
            {availabilities.length} jadwal
          </span>
        </div>

        {/* Daftar Ketersediaan (Read-Only) */}
        <section className="space-y-3 pb-4">
          {isLoading ? (
            <ListSkeleton count={3} />
          ) : availabilities.length === 0 ? (
            <EmptyStateCard
              icon={<CalendarClock className="w-5 h-5" />}
              title="Tidak ada jadwal ketersediaan"
              description="Belum ada jadwal ketersediaan staff yang cocok dengan filter staff atau rentang tanggal yang dipilih."
              actionLabel={hasCustomFilter ? 'Reset Filter' : undefined}
              onAction={hasCustomFilter ? handleResetFilters : undefined}
            />
          ) : (
            availabilities.map((avail) => {
              const prof =
                avail.profession ?? professionById.get(avail.professionId)
              const startDate = avail.tanggalMulai ?? avail.tanggal
              const endDate = avail.tanggalSelesai ?? startDate
              const jenisProfesi = prof?.jenisProfesi as Profesi | undefined
              const bidangKeahlian = prof?.bidangKeahlian as
                | Keahlian
                | null
                | undefined

              return (
                <article
                  key={avail.id}
                  className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex items-start gap-3.5"
                >
                  {/* Status Icon */}
                  {avail.status ? (
                    <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-500 flex items-center justify-center shrink-0 mt-0.5">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/60 text-orange-500 flex items-center justify-center shrink-0 mt-0.5">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                  )}

                  {/* Psychologist / Therapist Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        {prof?.nama ?? `Staff #${avail.professionId}`}
                      </h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                          avail.status
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                            : 'bg-orange-50 dark:bg-orange-950/60 text-orange-500 dark:text-orange-400'
                        }`}
                      >
                        {avail.status ? 'Tersedia' : 'Berhalangan'}
                      </span>
                    </div>

                    {jenisProfesi && (
                      <p className="text-[11px] text-[#1D74F5] dark:text-blue-400 font-medium mt-0.5">
                        {PROFESI_LABELS[jenisProfesi]}
                        {bidangKeahlian
                          ? ` • ${KEAHLIAN_LABELS[bidangKeahlian]}`
                          : ''}
                      </p>
                    )}

                    <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 mt-1.5">
                      {formatDateRangeLabel(startDate, endDate)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Jam :{' '}
                      {formatTimeRangeWIB(avail.waktuMulai, avail.waktuSelesai)}
                    </p>
                    {avail.keterangan && (
                      <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-0.5">
                        Keterangan: {avail.keterangan}
                      </p>
                    )}
                  </div>
                </article>
              )
            })
          )}
        </section>
      </main>
    </MobileShell>
  )
}
