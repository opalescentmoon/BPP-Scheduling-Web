import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  Clipboard,
  FilePlus2,
  IdCard,
  Menu,
  HeartHandshake,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MobileShell } from '../components/MobileShell'
import { SidebarDrawer } from '../components/SidebarDrawer'
import { getRoleSubtitle } from '../constants/professionLabels'
import { useScheduling } from '../context/schedulingStore'
import { useUpdateScheduleStatusMutation } from '../hooks/useSchedules'
import { getApiErrorMessage } from '../services/apiClient'
import {
  formatShortDate,
  formatTimeRangeWIB,
  isScheduleLocked,
} from '../services/schedulingService'

export function DashboardPage() {
  const navigate = useNavigate()
  const { currentUser, upcomingSchedule, lastCompletedSchedule } =
    useScheduling()
  const statusMutation = useUpdateScheduleStatusMutation()
  const [statusError, setStatusError] = useState('')
  // A session can only be marked done once its day has come (WIB).
  const canComplete =
    upcomingSchedule !== null && isScheduleLocked(upcomingSchedule.tanggal)

  const markCompleted = async (id: number) => {
    setStatusError('')
    try {
      await statusMutation.mutateAsync({ id, status: true })
    } catch (err) {
      setStatusError(getApiErrorMessage(err, 'Gagal mengubah status sesi.'))
    }
  }

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [viewModeOverride, setViewModeOverride] = useState<
    'auto' | 'pending' | 'completed'
  >('auto')

  const firstName = (currentUser?.nama ?? 'Pengguna').split(' ')[0]
  const roleLabel = getRoleSubtitle(currentUser)

  const showPendingCard =
    viewModeOverride === 'pending'
      ? Boolean(upcomingSchedule)
      : viewModeOverride === 'completed'
        ? false
        : Boolean(upcomingSchedule)

  const activeCompleted = lastCompletedSchedule ?? upcomingSchedule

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

        {/* Subtle status view switcher when both pending & completed schedules exist. 
        temporary buat perbandingan selesai vs blm selesai */}
        {upcomingSchedule && lastCompletedSchedule && (
          <button
            type="button"
            onClick={() =>
              setViewModeOverride((prev) =>
                prev === 'completed' ? 'pending' : 'completed',
              )
            }
            title="Beralih tampilan status sesi"
            className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            {showPendingCard ? 'Lihat Selesai' : 'Lihat Berikutnya'}
          </button>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 px-5 py-5 space-y-6 overflow-y-auto">
        {/* Session Status Hero Card (Belum Selesai vs Sudah Selesai) */}
        {showPendingCard && upcomingSchedule ? (
          <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-xs font-medium text-slate-400 dark:text-slate-400">
                Jadwal Berikutnya
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                Belum Selesai
              </span>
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
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  Dengan: {upcomingSchedule.profession.nama}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                  {formatShortDate(upcomingSchedule.tanggal, true)} • {' '}
                  {formatTimeRangeWIB(
                    upcomingSchedule.waktuMulai,
                    upcomingSchedule.waktuSelesai,
                  )}{' '}
                  • {upcomingSchedule.room.namaRuangan}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  navigate(`/schedule/${upcomingSchedule.id}/edit`)
                }
                className="flex-1 h-9 rounded-lg bg-[#EEF4FF] dark:bg-blue-950/60 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 text-[#1D74F5] dark:text-blue-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>Kelola Jadwal Layanan</span>
              </button>
              <button
                type="button"
                onClick={() => void markCompleted(upcomingSchedule.id)}
                disabled={!canComplete || statusMutation.isPending}
                title={
                  canComplete
                    ? 'Tandai sesi ini sudah selesai'
                    : 'Sesi baru dapat ditandai selesai pada hari-H'
                }
                className="h-9 px-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold hover:bg-emerald-100/70 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {statusMutation.isPending ? '…' : 'Selesai'}
              </button>
            </div>
            {statusError && (
              <p role="alert" className="mt-2 text-[11px] text-red-600 dark:text-red-300">
                {statusError}
              </p>
            )}
          </section>
        ) : activeCompleted ? (
          <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-xs font-medium text-slate-400 dark:text-slate-400">
                Jadwal Terakhir
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                Sudah Selesai
              </span>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-500 flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                  Klien {activeCompleted.client.kodeKlien}:{' '}
                  {activeCompleted.client.nama}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Dengan: {activeCompleted.profession.nama}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                  {activeCompleted.service.namaLayanan} • {' '}
                  {activeCompleted.room.namaRuangan}
                </p>
              </div>
            </div>
          </section>
        ) : (
          <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-5 border border-slate-100 dark:border-slate-800 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Belum ada jadwal layanan
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Silakan tambahkan jadwal baru melalui menu Buat Jadwal.
            </p>
          </section>
        )}

        {/* Aktivitas Cepat (2x2 Grid) */}
        <section>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
            Aktivitas Cepat
          </h2>

          <div className="grid grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => navigate('/schedule/new')}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:border-blue-200 dark:hover:border-blue-800 active:scale-[0.98] text-left flex flex-col justify-between min-h-28 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1D74F5] flex items-center justify-center">
                <FilePlus2 className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-3 leading-snug">
                Buat Jadwal
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/schedules')}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:border-indigo-200 dark:hover:border-indigo-800 active:scale-[0.98] text-left flex flex-col justify-between min-h-28 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <CalendarCheck2 className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-3 leading-snug">
                Lihat / Kelola
                <br />
                Jadwal
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/user-data')}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:border-amber-200 dark:hover:border-amber-800 active:scale-[0.98] text-left flex flex-col justify-between min-h-28 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 flex items-center justify-center">
                <IdCard className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-3 leading-snug">
                Data Pengguna
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/availability')}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:border-emerald-200 dark:hover:border-emerald-800 active:scale-[0.98] text-left flex flex-col justify-between min-h-28 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-3 leading-snug">
                Ketersediaan
                <br />
                Psikolog/Terapis
              </span>
            </button>
          </div>
        </section>

        {/* Buku Panduan Banner Card */}
        <section>
          <button
            type="button"
            onClick={() => navigate('/guide')}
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

