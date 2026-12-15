import { CalendarClock, CheckCircle2, Pencil, Trash2, X } from 'lucide-react'
import { useRef, useState } from 'react'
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
import {
  formatTimeRangeWIB,
  getJakartaDayOfWeek,
  isWithinOperationalHours,
  OPERATIONAL_END_TIME,
  OPERATIONAL_START_TIME,
  todayInJakarta,
} from '../../services/schedulingService'
import { formatDateRangeLabel } from '../../services/userService'
import type { StaffAvailabilityEntry } from '../../types/scheduling'

const AVAILABILITY_OPERATIONAL_MESSAGE =
  'Jadwal ketersediaan hanya dapat diatur pada hari operasional biro (Senin–Sabtu, pukul 09.00–16.00 WIB).'
const DAY_MS = 24 * 60 * 60 * 1000

/** Today in WIB, or Monday if today is Sunday (non-operational day). */
function defaultOperationalDateWIB(now: Date = new Date()): string {
  const today = todayInJakarta(now)
  if (getJakartaDayOfWeek(today) !== 0) return today
  const [y, m, d] = today.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)
}

/** True when any date in the inclusive WIB range `[startIso, endIso]` falls on Sunday. */
function hasSundayInRangeWIB(startIso: string, endIso: string): boolean {
  if (!startIso || !endIso || endIso < startIso) return false
  const startDay = getJakartaDayOfWeek(startIso)
  if (startDay < 0) return false
  if (startDay === 0) return true
  const startMs = new Date(`${startIso}T00:00:00+07:00`).getTime()
  const endMs = new Date(`${endIso}T00:00:00+07:00`).getTime()
  const diffDays = Math.round((endMs - startMs) / DAY_MS)
  return diffDays >= 7 - startDay
}

export function StaffAvailabilityPage() {
  const {
    availabilities,
    isLoading,
    isError,
    error,
    refetch,
    saveAvailability,
    updateAvailability,
    removeAvailability,
    isSaving,
    isUpdating,
  } = useStaffAvailabilitiesState()

  const formRef = useRef<HTMLFormElement>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [initialDate] = useState(() => defaultOperationalDateWIB())
  const [monthIndex, setMonthIndex] = useState(
    () => Number(initialDate.split('-')[1]) - 1,
  )
  const [year, setYear] = useState(() => Number(initialDate.split('-')[0]))
  const [tanggalMulai, setTanggalMulai] = useState<string>(initialDate)
  const [tanggalSelesai, setTanggalSelesai] = useState<string>(initialDate)
  const [waktuMulai, setWaktuMulai] = useState(OPERATIONAL_START_TIME)
  const [waktuSelesai, setWaktuSelesai] = useState(OPERATIONAL_END_TIME)
  const [status, setStatus] = useState<boolean>(true)
  const [keterangan, setKeterangan] = useState('')
  const [formError, setFormError] = useState('')
  const [savedNotice, setSavedNotice] = useState('')

  const isEditing = editingId !== null
  const isSubmitting = isSaving || isUpdating

  const resetForm = () => {
    const nextDate = defaultOperationalDateWIB()
    const [y, m] = nextDate.split('-').map(Number)
    setEditingId(null)
    setMonthIndex(m - 1)
    setYear(y)
    setTanggalMulai(nextDate)
    setTanggalSelesai(nextDate)
    setWaktuMulai(OPERATIONAL_START_TIME)
    setWaktuSelesai(OPERATIONAL_END_TIME)
    setStatus(true)
    setKeterangan('')
    setFormError('')
  }

  const handleStartEdit = (item: StaffAvailabilityEntry) => {
    setEditingId(item.id)
    setTanggalMulai(item.tanggalMulai)
    setTanggalSelesai(item.tanggalSelesai)
    setWaktuMulai(item.waktuMulai)
    setWaktuSelesai(item.waktuSelesai)
    setStatus(item.status)
    setKeterangan(item.keterangan ?? '')
    setFormError('')
    setSavedNotice('')

    const [y, m] = item.tanggalMulai.split('-').map(Number)
    if (y && m) {
      setYear(y)
      setMonthIndex(m - 1)
    }

    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleCancelEdit = () => {
    resetForm()
    setSavedNotice('')
  }

  const handleDaySelect = (iso: string) => {
    if (getJakartaDayOfWeek(iso) === 0) return
    setSavedNotice('')
    setFormError('')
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

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!tanggalMulai || !tanggalSelesai) {
      setFormError('Pilih tanggal ketersediaan terlebih dahulu.')
      return
    }
    if (tanggalSelesai < tanggalMulai) {
      setFormError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.')
      return
    }
    if (hasSundayInRangeWIB(tanggalMulai, tanggalSelesai)) {
      setFormError(AVAILABILITY_OPERATIONAL_MESSAGE)
      return
    }
    if (!waktuMulai || !waktuSelesai || waktuSelesai <= waktuMulai) {
      setFormError('Jam selesai harus lebih besar dari jam mulai.')
      return
    }
    if (!isWithinOperationalHours(waktuMulai, waktuSelesai)) {
      setFormError(AVAILABILITY_OPERATIONAL_MESSAGE)
      return
    }

    setFormError('')
    const payload = {
      tanggalMulai,
      tanggalSelesai,
      waktuMulai,
      waktuSelesai,
      status,
      keterangan,
    }

    try {
      if (editingId !== null) {
        await updateAvailability({ id: editingId, input: payload })
        resetForm()
        setSavedNotice('Jadwal ketersediaan berhasil diperbarui.')
      } else {
        await saveAvailability(payload)
        setKeterangan('')
        setSavedNotice('Jadwal ketersediaan berhasil disimpan.')
      }
    } catch (err) {
      setSavedNotice('')
      setFormError(
        getApiErrorMessage(
          err,
          editingId !== null
            ? 'Gagal memperbarui jadwal ketersediaan.'
            : 'Gagal menyimpan jadwal ketersediaan.',
        ),
      )
    }
  }

  const handleRemove = async (id: number) => {
    setSavedNotice('')
    try {
      await removeAvailability(id)
      if (editingId === id) {
        resetForm()
      }
      setFormError('')
    } catch (err) {
      setFormError(
        getApiErrorMessage(err, 'Gagal menghapus jadwal ketersediaan.'),
      )
    }
  }

  const selectedDateSummary = formatDateRangeLabel(
    tanggalMulai,
    tanggalSelesai,
    'Pilih tanggal pada kalender',
  )
  const hasSundaySelected = hasSundayInRangeWIB(tanggalMulai, tanggalSelesai)
  const isTimeOutsideOperational = Boolean(
    waktuMulai &&
      waktuSelesai &&
      waktuSelesai > waktuMulai &&
      !isWithinOperationalHours(waktuMulai, waktuSelesai),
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

        <form
          ref={formRef}
          noValidate
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {isEditing ? 'Edit Jadwal Ketersediaan' : 'Jadwal Ketersediaan'}
            </h2>
            {isEditing && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              >
                <X className="w-3.5 h-3.5" />
                <span>Batal Edit</span>
              </button>
            )}
          </div>

          {isEditing && (
            <div className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 px-3.5 py-2 text-[11px] text-[#1D74F5] dark:text-blue-300">
              Sedang mengubah jadwal ketersediaan terpilih. Perbarui data lalu
              tekan <strong>Simpan Perubahan</strong>.
            </div>
          )}

          {/* Interactive Calendar matching Second Wireframe */}
          <CalendarRangeCard
            monthIndex={monthIndex}
            year={year}
            onMonthChange={setMonthIndex}
            onYearChange={setYear}
            rangeStart={tanggalMulai}
            rangeEnd={tanggalSelesai}
            onDaySelect={handleDaySelect}
            disableSundays
          />

          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300"
            >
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
                <span
                  className={`text-[11px] font-semibold ${
                    hasSundaySelected
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-[#1D74F5] dark:text-blue-400'
                  }`}
                >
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
              {hasSundaySelected ? (
                <p className="mt-1 text-[10px] font-medium text-red-600 dark:text-red-400">
                  Hari Minggu di luar hari operasional biro (Senin–Sabtu).
                </p>
              ) : (
                <p className="mt-1 text-[10px] text-slate-400">
                  Hari operasional biro: Senin–Sabtu (hari Minggu tidak
                  tersedia).
                </p>
              )}
            </div>

            {/* Jam (WIB) */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Jam (WIB)
              </label>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <input
                  type="time"
                  min={OPERATIONAL_START_TIME}
                  max={OPERATIONAL_END_TIME}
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
                  min={
                    waktuMulai && waktuMulai > OPERATIONAL_START_TIME
                      ? waktuMulai
                      : OPERATIONAL_START_TIME
                  }
                  max={OPERATIONAL_END_TIME}
                  value={waktuSelesai}
                  onChange={(e) => setWaktuSelesai(e.target.value)}
                  aria-label="Jam selesai"
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
                />
              </div>
              {isTimeOutsideOperational ? (
                <p className="mt-1 text-[10px] font-medium text-red-600 dark:text-red-400">
                  Jam di luar jam operasional biro (09.00–16.00 WIB).
                </p>
              ) : (
                <p className="mt-1 text-[10px] text-slate-400">
                  Jam operasional biro: Senin–Sabtu, pukul 09.00–16.00 WIB.
                </p>
              )}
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

          <div className="flex items-center gap-2">
            {isEditing && (
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={isSubmitting}
                className="flex-1 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition disabled:opacity-60"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 h-10 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] active:scale-[0.99] text-white text-xs font-semibold shadow-sm transition disabled:opacity-60"
            >
              {isSubmitting
                ? 'Menyimpan...'
                : isEditing
                  ? 'Simpan Perubahan'
                  : 'Simpan Jadwal Ketersediaan'}
            </button>
          </div>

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
              {availabilities.map((item) => {
                const isSelectedForEdit = editingId === item.id
                return (
                  <article
                    key={item.id}
                    className={`bg-[#F7F9FC] dark:bg-slate-800/80 rounded-xl p-3.5 border flex items-start justify-between gap-3 transition ${
                      isSelectedForEdit
                        ? 'border-[#1D74F5] ring-1 ring-[#1D74F5]/20'
                        : 'border-slate-100 dark:border-slate-700/70'
                    }`}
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
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(item)}
                        aria-label="Edit jadwal ketersediaan"
                        title="Edit jadwal ketersediaan"
                        className={`w-8 h-8 rounded-lg flex items-center justify-center transition ${
                          isSelectedForEdit
                            ? 'text-[#1D74F5] bg-blue-50 dark:bg-blue-950/50'
                            : 'text-slate-400 hover:text-[#1D74F5] hover:bg-blue-50 dark:hover:bg-blue-950/30'
                        }`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemove(item.id)}
                        aria-label="Hapus jadwal ketersediaan"
                        title="Hapus jadwal ketersediaan"
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </main>
    </MobileShell>
  )
}
