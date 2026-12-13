import {
  BookOpen,
  CalendarCheck2,
  CalendarClock,
  ChevronRight,
  Clipboard,
  Menu,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarRangeCard } from '../../components/CalendarRangeCard'
import { MobileShell } from '../../components/MobileShell'
import { ScheduleStatusBadge } from '../../components/ScheduleStatusControls'
import { getRoleSubtitle } from '../../constants/professionLabels'
import { SidebarDrawer } from '../../components/SidebarDrawer'
import {
  DashboardCardSkeleton,
  EmptyStateCard,
  ErrorBanner,
} from '../../components/StateCards'
import { useRoleSchedulesState } from '../../hooks/useDashboardData'
import { getApiErrorMessage } from '../../services/apiClient'
import {
  formatIndonesianFullDate,
  formatTimeRangeWIB,
  ROLE_LABELS,
} from '../../services/schedulingService'
import { Role } from '../../types/scheduling'

export function StaffDashboardPage() {
  const navigate = useNavigate()
  const { profile, schedules, isLoading, isError, error, refetch } =
    useRoleSchedulesState()

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [monthIndex, setMonthIndex] = useState(() => new Date().getMonth())
  const [year, setYear] = useState(() => new Date().getFullYear())

  const firstName = (profile?.nama ?? 'Pengguna').split(' ')[0]
  const roleLabel = getRoleSubtitle(profile) || ROLE_LABELS[Role.STAFF]

  const upcomingSchedule = useMemo(() => {
    const pending = schedules.filter((s) => s.status === 'SCHEDULED')
    return pending.length > 0 ? pending[0] : null
  }, [schedules])

  const highlightedDates = useMemo(
    () =>
      new Set(
        schedules
          .filter((s) => s.status === 'SCHEDULED')
          .map((s) => s.tanggal),
      ),
    [schedules],
  )

  return (
    <MobileShell>
      <SidebarDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* Dashboard Top Bar */}
      <header className="bg-white dark:bg-slate-900 px-5 pt-5 pb-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Buka menu"
            className="w-9 h-9 -ml-1.5 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-[15px] font-bold text-slate-900 dark:text-white leading-tight">
              Selamat pagi, {firstName}!
            </h1>
            <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-0.5">
              {roleLabel}
            </p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-5 py-5 space-y-6 overflow-y-auto">
        {isError && (
          <ErrorBanner
            message={getApiErrorMessage(
              error,
              'Gagal memuat informasi profil pengguna.',
            )}
            onRetry={() => void refetch()}
          />
        )}

        {/* Next Session Card (Read-Only for Staff) */}
        {isLoading ? (
          <DashboardCardSkeleton />
        ) : upcomingSchedule ? (
          <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-xs font-medium text-slate-400 dark:text-slate-400">
                Jadwal Berikutnya
              </span>
              <ScheduleStatusBadge status={upcomingSchedule.status} />
            </div>

            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-500 flex items-center justify-center shrink-0 mt-0.5">
                <Clipboard className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                  Klien {upcomingSchedule.client.kodeKlien}:{' '}
                  {upcomingSchedule.client.nama}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Hari/Tanggal :{' '}
                  {formatIndonesianFullDate(upcomingSchedule.tanggal)}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                  Jam :{' '}
                  {formatTimeRangeWIB(
                    upcomingSchedule.waktuMulai,
                    upcomingSchedule.waktuSelesai,
                  )}{' '}
                  â€¢ {upcomingSchedule.room.namaRuangan}
                </p>
              </div>
            </div>
          </section>
        ) : (
          <EmptyStateCard
            icon={<Clipboard className="w-5 h-5" />}
            title="Belum ada jadwal layanan mendatang"
            description="Jadwal sesi konseling atau terapi Anda akan tampil di sini setelah dijadwalkan oleh Admin."
            actionLabel="Atur Jadwal Ketersediaan"
            onAction={() => navigate('/staff/availability')}
          />
        )}

        {/* Jadwal Layanan Calendar Preview (Second Wireframe) */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Jadwal Layanan
            </h2>
            <button
              type="button"
              onClick={() => navigate('/staff/schedules')}
              className="text-[11px] font-semibold text-[#1D74F5] dark:text-blue-400 hover:underline flex items-center gap-0.5"
            >
              <span>Lihat Semua</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <CalendarRangeCard
            monthIndex={monthIndex}
            year={year}
            onMonthChange={setMonthIndex}
            onYearChange={setYear}
            highlightedDates={highlightedDates}
            compact
            onDaySelect={(iso) =>
              navigate('/staff/schedules', { state: { selectedDate: iso } })
            }
          />
        </section>

        {/* Aktivitas Cepat (Staff 2-Card Grid matching Second Wireframe) */}
        <section>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
            Aktivitas Cepat
          </h2>

          <div className="grid grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => navigate('/staff/availability')}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:border-blue-200 dark:hover:border-blue-800 active:scale-[0.98] text-left flex flex-col justify-between min-h-28 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1D74F5] flex items-center justify-center">
                <CalendarClock className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-3 leading-snug">
                Atur Jadwal
                <br />
                Ketersediaan
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/staff/schedules')}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:border-indigo-200 dark:hover:border-indigo-800 active:scale-[0.98] text-left flex flex-col justify-between min-h-28 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <CalendarCheck2 className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-3 leading-snug">
                Lihat Jadwal
                <br />
                Pelayanan
              </span>
            </button>
          </div>
        </section>

        {/* Buku Panduan Banner Card */}
        <section>
          <button
            type="button"
            onClick={() => navigate('/staff/guide')}
            className="w-full bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:border-fuchsia-200 dark:hover:border-fuchsia-900 active:scale-[0.99] flex items-center gap-3.5 text-left transition"
          >
            <div className="w-10 h-10 rounded-xl bg-fuchsia-50 dark:bg-fuchsia-950/60 text-fuchsia-600 dark:text-fuchsia-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Buku Panduan
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-400 leading-snug mt-0.5">
                Bingung cara pakai aplikasi?
                <br />
                Cek di sini!
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </section>
      </main>
    </MobileShell>
  )
}

