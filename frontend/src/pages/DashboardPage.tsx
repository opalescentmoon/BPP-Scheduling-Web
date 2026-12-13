import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  Clipboard,
  Database,
  FilePlus2,
  HeartHandshake,
  IdCard,
  Menu,
  RefreshCw,
  UserCog,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MobileShell } from '../components/MobileShell'
import {
  ScheduleStatusBadge,
  UpdateScheduleStatusModal,
} from '../components/ScheduleStatusControls'
import { SCHEDULE_STATUS_META } from '../constants/scheduleStatus'
import { SidebarDrawer } from '../components/SidebarDrawer'
import { getRoleSubtitle } from '../constants/professionLabels'
import { useScheduling } from '../context/schedulingStore'
import {
  formatShortDate,
  formatTimeRangeWIB,
} from '../services/schedulingService'
import type { ScheduleWithRelations } from '../types/scheduling'

export function DashboardPage() {
  const navigate = useNavigate()
  const { currentUser, upcomingSchedule, lastCompletedSchedule } =
    useScheduling()
  const [statusTarget, setStatusTarget] =
    useState<ScheduleWithRelations | null>(null)
  const [statusNotice, setStatusNotice] = useState('')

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
        {statusNotice && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* Session Status Hero Card */}
        {showPendingCard && upcomingSchedule ? (
          <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-xs font-medium text-slate-400 dark:text-slate-400">
                Jadwal Berikutnya
              </span>
              <ScheduleStatusBadge status={upcomingSchedule.status} />
            </div>

            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#1D74F5] flex items-center justify-center shrink-0 mt-0.5">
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
                <span>Kelola Jadwal</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusNotice('')
                  setStatusTarget(upcomingSchedule)
                }}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1 transition"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Ubah Status</span>
              </button>
            </div>
          </section>
        ) : activeCompleted ? (
          <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-xs font-medium text-slate-400 dark:text-slate-400">
                Jadwal Terakhir
              </span>
              <ScheduleStatusBadge status={activeCompleted.status} />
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

            <button
              type="button"
              onClick={() => navigate('/admin/master-data')}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:border-cyan-200 dark:hover:border-cyan-800 active:scale-[0.98] text-left flex flex-col justify-between min-h-28 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                <Database className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-3 leading-snug">
                Master Data
                <br />
                Ruang & Layanan
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/admin/staff')}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] hover:border-violet-200 dark:hover:border-violet-800 active:scale-[0.98] text-left flex flex-col justify-between min-h-28 transition"
            >
              <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                <UserCog className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-3 leading-snug">
                Manajemen
                <br />
                Data Staff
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

      <UpdateScheduleStatusModal
        schedule={statusTarget}
        role={currentUser?.role}
        onClose={() => setStatusTarget(null)}
        onSuccess={(updated) => {
          setStatusNotice(
            `Status jadwal Klien ${updated.client.nama} diperbarui menjadi ${SCHEDULE_STATUS_META[updated.status].label}.`,
          )
        }}
      />
    </MobileShell>
  )
}

