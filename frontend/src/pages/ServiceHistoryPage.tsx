import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import { useScheduling } from '../context/schedulingStore'
import {
  formatIndonesianFullDate,
  formatTimeRangeWIB,
} from '../services/schedulingService'

export function ServiceHistoryPage() {
  const { schedules } = useScheduling()

  const completedSchedules = schedules.filter((s) => s.status)

  return (
    <MobileShell>
      <MobileHeader title="Riwayat Jadwal Pelayanan" backTo="/dashboard" />

      <main className="flex-1 px-4 py-5 space-y-4 overflow-y-auto">
        {completedSchedules.length === 0 ? (
          <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-6 text-center border border-slate-100 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Belum ada riwayat layanan yang selesai.
            </p>
          </div>
        ) : (
          completedSchedules.map((sched) => (
            <article
              key={sched.id}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
            >
              <h2 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wide">
                KLIEN {sched.client.kodeKlien}: {sched.client.nama}
              </h2>

              <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-700/70 text-[11px] text-slate-500 dark:text-slate-400">
                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-400">Psikolog/Terapis</span>
                  <span className="font-medium text-slate-700 dark:text-slate-200 text-right">
                    {sched.profession.nama}
                  </span>
                </div>

                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-400">Layanan &amp; Ruang</span>
                  <span className="font-medium text-slate-700 dark:text-slate-200 text-right">
                    {sched.service.namaLayanan} • {sched.room.namaRuangan}
                  </span>
                </div>

                <div className="py-2 flex items-center justify-between gap-2">
                  <span className="text-slate-400">Waktu Sesi</span>
                  <span className="font-medium text-slate-700 dark:text-slate-200 text-right">
                    {formatIndonesianFullDate(sched.tanggal)} (
                    {formatTimeRangeWIB(sched.waktuMulai, sched.waktuSelesai)})
                  </span>
                </div>
              </div>

              <div className="mt-3 w-full py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 text-[11px] font-extrabold tracking-wider text-center uppercase">
                STATUS: SELESAI
              </div>
            </article>
          ))
        )}
      </main>
    </MobileShell>
  )
}
