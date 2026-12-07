import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import { useScheduling } from '../context/schedulingStore'
import {
  KEAHLIAN_LABELS,
  PROFESI_LABELS,
} from '../services/schedulingService'

export function PsychologistAvailabilityPage() {
  const { professions, availabilities } = useScheduling()

  return (
    <MobileShell>
      <MobileHeader title="Ketersediaan Psikolog" backTo="/dashboard" />

      <main className="flex-1 px-4 py-5 space-y-3 overflow-y-auto">
        {professions.map((prof) => {
          const avail = availabilities.find((a) => a.professionId === prof.id)
          const isAvailable = avail ? avail.status : true

          return (
            <article
              key={prof.id}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex items-center gap-3.5"
            >
              {/* Status Icon */}
              {isAvailable ? (
                <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-500 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/60 text-orange-500 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
              )}

              {/* Psychologist / Therapist Details */}
              <div className="flex-1 min-w-0">
                <h2 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                  {prof.nama}
                </h2>
                <p className="text-[11px] text-[#1D74F5] dark:text-blue-400 font-medium mt-0.5">
                  {PROFESI_LABELS[prof.jenisProfesi]}
                  {prof.bidangKeahlian
                    ? ` • ${KEAHLIAN_LABELS[prof.bidangKeahlian]}`
                    : ''}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-0.5 truncate">
                  Keterangan:{' '}
                  {avail?.keterangan ?? 'Jadwal reguler BPP Consultant'}
                </p>
              </div>

              {/* Status Badge */}
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                  isAvailable
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                    : 'bg-orange-50 dark:bg-orange-950/60 text-orange-500 dark:text-orange-400'
                }`}
              >
                {isAvailable ? 'Tersedia' : 'Berhalangan'}
              </span>
            </article>
          )
        })}
      </main>
    </MobileShell>
  )
}
