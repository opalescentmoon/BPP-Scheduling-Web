import { CalendarClock, CheckCircle2, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { CalendarRangeCard } from '../../components/CalendarRangeCard'
import { MobileHeader } from '../../components/MobileHeader'
import { MobileShell } from '../../components/MobileShell'
import {
  EmptyStateCard,
  ErrorBanner,
  ListSkeleton,
} from '../../components/StateCards'
import { useStaffAvailabilitiesState } from '../../hooks/useDashboardData'
import { getApiErrorMessage } from '../../services/apiClient'
import { formatTimeRangeWIB } from '../../services/schedulingService'
import { formatDateRangeLabel } from '../../services/userService'

function toIsoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function StaffAvailabilityPage() {
  const {
    availabilities,
    isLoading,
    isError,
    error,
    refetch,
    saveAvailability,
    removeAvailability,
  } = useStaffAvailabilitiesState()

  const [monthIndex, setMonthIndex] = useState(() => new Date().getMonth())
  const [year, setYear] = useState(() => new Date().getFullYear())
  const [tanggalMulai, setTanggalMulai] = useState<string>(() =>
    toIsoDate(new Date()),
  )
  const [tanggalSelesai, setTanggalSelesai] = useState<string>(() =>
    toIsoDate(new Date()),
  )
  const [waktuMulai, setWaktuMulai] = useState('09:00')
  const [waktuSelesai, setWaktuSelesai] = useState('16:00')
  const [status, setStatus] = useState<boolean>(true)
  const [keterangan, setKeterangan] = useState('')
  const [formError, setFormError] = useState('')
  const [savedNotice, setSavedNotice] = useState('')

  const handleDaySelect = (iso: string) => {
    setSavedNotice('')
    if (!tanggalMulai || tanggalSelesai !== tanggalMulai) {
      setTanggalMulai(iso)
      setTanggalSelesai(iso)
      return
    }
    if (iso < tanggalMulai) {
      setTanggalSelesai(tanggalMulai)
      setTanggalMulai(iso)
    } else {
      setTanggalSelesai(iso)
    }
  }

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!tanggalMulai || !tanggalSelesai) {
      setFormError('Pilih tanggal ketersediaan terlebih dahulu.')
      return
    }
    if (tanggalSelesai < tanggalMulai) {
      setFormError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.')
      return
    }
    if (!waktuMulai || !waktuSelesai || waktuSelesai <= waktuMulai) {
      setFormError('Jam selesai harus lebih besar dari jam mulai.')
      return
    }

    setFormError('')
    saveAvailability({
      tanggalMulai,
      tanggalSelesai,
      waktuMulai,
      waktuSelesai,
      status,
      keterangan,
    })
    setKeterangan('')
    setSavedNotice(
      'Jadwal ketersediaan berhasil disimpan untuk sesi ini.',
    )
  }

  const selectedDateSummary = formatDateRangeLabel(
    tanggalMulai,
    tanggalSelesai,
    'Pilih tanggal pada kalender',
  )

  return (
    <MobileShell bgWhite>
      <MobileHeader
        title="Pengaturan Jadwal"
        variant="close"
        backTo="/staff"
      />

      <main className="flex-1 px-6 py-5 space-y-6 overflow-y-auto">
        {isError && (
          <ErrorBanner
            message={getApiErrorMessage(
              error,
              'Gagal memuat profil pengguna.',
            )}
            onRetry={() => void refetch()}
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Jadwal Ketersediaan
          </h2>

          {/* Interactive Calendar matching Second Wireframe */}
          <CalendarRangeCard
            monthIndex={monthIndex}
            year={year}
            onMonthChange={setMonthIndex}
            onYearChange={setYear}
            rangeStart={tanggalMulai}
            rangeEnd={tanggalSelesai}
            onDaySelect={handleDaySelect}
          />

          {formError && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300">
              {formError}
            </div>
          )}

          {savedNotice && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div className="space-y-3.5">
            {/* Hari, Tanggal */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-medium text-slate-400">
                  Hari, Tanggal
                </label>
                <span className="text-[11px] font-semibold text-[#1D74F5] dark:text-blue-400">
                  {selectedDateSummary}
                </span>
              </div>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <input
                  type="date"
                  value={tanggalMulai}
                  onChange={(e) => {
                    const next = e.target.value
                    setTanggalMulai(next)
                    if (next > tanggalSelesai) setTanggalSelesai(next)
                  }}
                  aria-label="Tanggal mulai"
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
                />
                <span className="text-xs font-semibold text-slate-400">
                  s/d
                </span>
                <input
                  type="date"
                  value={tanggalSelesai}
                  min={tanggalMulai}
                  onChange={(e) => setTanggalSelesai(e.target.value)}
                  aria-label="Tanggal selesai"
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
                />
              </div>
            </div>

            {/* Jam (WIB) */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Jam (WIB)
              </label>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <input
                  type="time"
                  value={waktuMulai}
                  onChange={(e) => setWaktuMulai(e.target.value)}
                  aria-label="Jam mulai"
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
                />
                <span className="text-xs font-semibold text-slate-400">
                  s/d
                </span>
                <input
                  type="time"
                  value={waktuSelesai}
                  onChange={(e) => setWaktuSelesai(e.target.value)}
                  aria-label="Jam selesai"
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
                />
              </div>
            </div>

            {/* Status Ketersediaan */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Status Ketersediaan
              </label>
              <select
                value={status ? 'available' : 'unavailable'}
                onChange={(e) => setStatus(e.target.value === 'available')}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
              >
                <option value="available">Tersedia</option>
                <option value="unavailable">Berhalangan</option>
              </select>
            </div>

            {/* Keterangan */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Keterangan (Opsional)
              </label>
              <input
                type="text"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Contoh: Tersedia untuk sesi pagi dan siang"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full h-10 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] active:scale-[0.99] text-white text-xs font-semibold shadow-sm transition"
          >
            Simpan Jadwal Ketersediaan
          </button>

          <p className="text-center text-[11px] leading-relaxed text-slate-400 px-3">
            Pastikan data yang dimasukkan sudah benar-benar sesuai dengan
            ketersediaan waktu anda.
          </p>
        </form>

        {/* Saved Availability Entries */}
        <section className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3 pb-4">
          <h3 className="text-xs font-bold text-slate-900 dark:text-white">
            Ketersediaan Tersimpan
          </h3>

          {isLoading ? (
            <ListSkeleton count={2} />
          ) : availabilities.length === 0 ? (
            <EmptyStateCard
              icon={<CalendarClock className="w-5 h-5" />}
              title="Belum ada jadwal ketersediaan"
              description="Tambahkan rentang tanggal dan jam layanan Anda melalui formulir di atas."
            />
          ) : (
            <div className="space-y-2.5">
              {availabilities.map((item) => (
                <article
                  key={item.id}
                  className="bg-[#F7F9FC] dark:bg-slate-800/80 rounded-xl p-3.5 border border-slate-100 dark:border-slate-700/70 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {formatDateRangeLabel(
                          item.tanggalMulai,
                          item.tanggalSelesai,
                        )}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          item.status
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                            : 'bg-orange-50 dark:bg-orange-950/60 text-orange-500 dark:text-orange-400'
                        }`}
                      >
                        {item.status ? 'Tersedia' : 'Berhalangan'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Jam : {formatTimeRangeWIB(item.waktuMulai, item.waktuSelesai)}
                    </p>
                    {item.keterangan && (
                      <p className="text-[11px] text-slate-400 dark:text-slate-400">
                        Keterangan: {item.keterangan}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAvailability(item.id)}
                    aria-label="Hapus jadwal ketersediaan"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </MobileShell>
  )
}
