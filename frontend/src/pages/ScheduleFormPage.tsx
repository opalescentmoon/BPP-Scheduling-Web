import {
  AlertTriangle,
  CalendarX2,
  CheckCircle2,
  Lock,
  RefreshCw,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { SubmitEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import {
  ScheduleStatusBadge,
  UpdateScheduleStatusModal,
} from '../components/ScheduleStatusControls'
import {
  getAllowedNextStatuses,
  SCHEDULE_STATUS_META,
} from '../constants/scheduleStatus'
import { EmptyStateCard, ListSkeleton } from '../components/StateCards'
import { useScheduling } from '../context/schedulingStore'
import {
  useCreateScheduleMutation,
  useScheduleLookups,
  useUpdateScheduleMutation,
} from '../hooks/useSchedules'
import { getApiErrorMessage } from '../services/apiClient'
import { getScheduleConflicts } from '../services/scheduleApi'
import {
  firstBookableDate,
  formatIndonesianFullDate,
  formatTimeRangeWIB,
  getAvailableWindows,
  hasUnavailableEntry,
  isOperationalDayInJakarta,
  isWithinAvailableWindows,
  isScheduleLocked,
  isWithinOperationalHours,
  OPERATIONAL_END_TIME,
  OPERATIONAL_SCHEDULE_MESSAGE,
  OPERATIONAL_START_TIME,
} from '../services/schedulingService'
import type {
  ScheduleConflict,
  SchedulePayload,
  ScheduleWithRelations,
} from '../types/scheduling'

const FIELD_CLASS =
  'w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] disabled:opacity-60 disabled:cursor-not-allowed'
const LABEL_CLASS = 'block text-[11px] font-medium text-slate-400 mb-1'

export function ScheduleFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEditMode = Boolean(id)
  const { getScheduleById, isSchedulesLoading } = useScheduling()
  const lookups = useScheduleLookups()

  const existing = id ? getScheduleById(Number(id)) : undefined
  const waiting = lookups.isLoading || (isEditMode && isSchedulesLoading)

  return (
    <MobileShell bgWhite>
      <MobileHeader
        title={isEditMode ? 'Pengaturan Jadwal' : 'Buat Jadwal'}
        variant="close"
        backTo={isEditMode ? '/schedules' : '/dashboard'}
      />

      {waiting ? (
        <div className="px-6 py-5">
          <ListSkeleton count={2} />
        </div>
      ) : isEditMode && !existing ? (
        <div className="px-6 py-5">
          <EmptyStateCard
            icon={<CalendarX2 className="w-5 h-5" />}
            title="Jadwal tidak ditemukan"
            description="Jadwal ini mungkin sudah dibatalkan oleh admin lain. Daftar jadwal telah diperbarui."
          />
        </div>
      ) : existing &&
        (isScheduleLocked(existing.tanggal) ||
          existing.status !== 'SCHEDULED') ? (
        <LockedSchedule schedule={existing} />
      ) : (
        // Keyed so the form re-initialises if the edited schedule changes underneath us.
        <ScheduleForm key={existing?.id ?? 'new'} existing={existing} />
      )}
    </MobileShell>
  )
}

function ScheduleForm({ existing }: { existing?: ScheduleWithRelations }) {
  const navigate = useNavigate()
  const { currentUser, availabilities } = useScheduling()
  const { clients, professions, rooms, services } = useScheduleLookups()
  const createMutation = useCreateScheduleMutation()
  const updateMutation = useUpdateScheduleMutation()
  const isSaving = createMutation.isPending || updateMutation.isPending
  const minDate = firstBookableDate()
  const [statusModalOpen, setStatusModalOpen] = useState(false)

  const [clientName, setClientName] = useState(existing?.client.nama ?? '')
  const [professionId, setProfessionId] = useState(existing?.professionId ?? 0)
  const [serviceId, setServiceId] = useState(existing?.serviceId ?? 0)
  const [roomId, setRoomId] = useState(existing?.roomId ?? 0)
  const [tanggal, setTanggal] = useState(existing?.tanggal ?? '')
  const [waktuMulai, setWaktuMulai] = useState(existing?.waktuMulai ?? '')
  const [waktuSelesai, setWaktuSelesai] = useState(existing?.waktuSelesai ?? '')
  const [error, setError] = useState('')
  const [conflicts, setConflicts] = useState<ScheduleConflict[]>([])

  // Only active rooms can be booked; keep the schedule's current room visible when editing.
  const roomOptions = rooms.filter((r) => r.status || r.id === existing?.roomId)

  // Time must follow the psikolog/terapis' "Tersedia" schedule for the chosen date.
  const windows = useMemo(
    () => getAvailableWindows(availabilities, professionId, tanggal),
    [availabilities, professionId, tanggal],
  )
  const canPickTime = Boolean(professionId && tanggal)
  const slotUnchanged =
    existing !== undefined &&
    existing.professionId === professionId &&
    existing.tanggal === tanggal &&
    existing.waktuMulai === waktuMulai &&
    existing.waktuSelesai === waktuSelesai
  const earliest = windows[0]?.waktuMulai ?? OPERATIONAL_START_TIME
  const latest = windows.reduce(
    (max, w) => (w.waktuSelesai > max ? w.waktuSelesai : max),
    windows[0]?.waktuSelesai ?? OPERATIONAL_END_TIME,
  )

  const validate = (): string | null => {
    if (!clientName.trim()) return 'Nama Klien wajib diisi.'
    if (!professionId) return 'Pilih Psikolog / Terapis.'
    if (!serviceId) return 'Pilih Jenis Layanan.'
    if (!roomId) return 'Pilih Ruangan.'
    if (!tanggal || !waktuMulai || !waktuSelesai) {
      return 'Hari/Tanggal dan Jam layanan wajib diisi.'
    }
    if (tanggal < minDate) {
      return 'Jadwal hanya dapat dibuat atau dipindahkan ke tanggal setelah hari ini (WIB).'
    }
    if (!isOperationalDayInJakarta(tanggal)) {
      return OPERATIONAL_SCHEDULE_MESSAGE
    }
    if (waktuSelesai <= waktuMulai) {
      return 'Jam mulai harus lebih awal dari jam selesai.'
    }
    if (!isWithinOperationalHours(waktuMulai, waktuSelesai)) {
      return OPERATIONAL_SCHEDULE_MESSAGE
    }
    if (
      !slotUnchanged &&
      !isWithinAvailableWindows(windows, waktuMulai, waktuSelesai)
    ) {
      return 'Jam layanan harus berada dalam jadwal ketersediaan Psikolog / Terapis pada tanggal tersebut.'
    }
    return null
  }

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isSaving) return
    const problem = validate()
    setConflicts([])
    if (problem) {
      setError(problem)
      return
    }
    setError('')

    const payload: SchedulePayload = {
      clientName: clientName.trim(),
      professionId,
      roomId,
      serviceId,
      tanggal,
      waktuMulai,
      waktuSelesai,
    }

    try {
      if (existing) {
        await updateMutation.mutateAsync({ id: existing.id, payload })
      } else {
        await createMutation.mutateAsync(payload)
      }
      navigate('/schedules', { state: { selectedDate: tanggal } })
    } catch (err) {
      setError(getApiErrorMessage(err, 'Gagal menyimpan jadwal.'))
      setConflicts(getScheduleConflicts(err))
    }
  }

  const isSundaySelected = Boolean(tanggal && !isOperationalDayInJakarta(tanggal))

  return (
    <form
      noValidate
      onSubmit={(e) => void handleSubmit(e)}
      className="flex-1 flex flex-col justify-between px-6 py-5 overflow-y-auto"
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Jadwal Layanan
          </h2>
          {existing && <ScheduleStatusBadge status={existing.status} />}
        </div>

        {error && (
          <div
            role="alert"
            className="mb-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300"
          >
            {conflicts.length > 0 ? (
              <ConflictList conflicts={conflicts} />
            ) : (
              error
            )}
          </div>
        )}

        <fieldset disabled={isSaving} className="space-y-3.5">
          <div>
            <label htmlFor="sched-client" className={LABEL_CLASS}>
              Nama Klien
            </label>
            <input
              id="sched-client"
              type="text"
              list="bpp-client-list"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Contoh: Andi"
              maxLength={120}
              className={FIELD_CLASS}
            />
            <datalist id="bpp-client-list">
              {clients.map((c) => (
                <option key={c.id} value={c.nama} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="sched-profession" className={LABEL_CLASS}>
              Psikolog / Terapis
            </label>
            <select
              id="sched-profession"
              value={professionId}
              onChange={(e) => {
                setProfessionId(Number(e.target.value))
                setWaktuMulai('')
                setWaktuSelesai('')
              }}
              className={FIELD_CLASS}
            >
              <option value={0} disabled>
                Pilih Psikolog / Terapis
              </option>
              {professions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sched-service" className={LABEL_CLASS}>
              Jenis Layanan
            </label>
            <select
              id="sched-service"
              value={serviceId}
              onChange={(e) => setServiceId(Number(e.target.value))}
              className={FIELD_CLASS}
            >
              <option value={0} disabled>
                Pilih Jenis Layanan
              </option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.namaLayanan}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sched-room" className={LABEL_CLASS}>
              Ruangan
            </label>
            <select
              id="sched-room"
              value={roomId}
              onChange={(e) => setRoomId(Number(e.target.value))}
              className={FIELD_CLASS}
            >
              <option value={0} disabled>
                Pilih Ruangan
              </option>
              {roomOptions.map((r) => (
                <option key={r.id} value={r.id} disabled={!r.status}>
                  {r.namaRuangan}
                  {r.status ? '' : ' (nonaktif)'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="sched-date"
                className="text-[11px] font-medium text-slate-400"
              >
                Hari, Tanggal
              </label>
              {tanggal && (
                <span
                  className={`text-[11px] font-semibold ${
                    isSundaySelected
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-[#1D74F5] dark:text-blue-400'
                  }`}
                >
                  {formatIndonesianFullDate(tanggal)}
                </span>
              )}
            </div>
            <input
              id="sched-date"
              type="date"
              min={minDate}
              value={tanggal}
              onChange={(e) => {
                setTanggal(e.target.value)
                setWaktuMulai('')
                setWaktuSelesai('')
              }}
              className={FIELD_CLASS}
            />
            {isSundaySelected ? (
              <p className="mt-1 text-[10px] font-medium text-red-600 dark:text-red-400">
                Hari Minggu di luar hari operasional biro (Senin–Sabtu).
              </p>
            ) : (
              <p className="mt-1 text-[10px] text-slate-400">
                Paling cepat {formatIndonesianFullDate(minDate)}. Hari-H dan
                hari Minggu tidak dapat dipilih.
              </p>
            )}
          </div>

          <div>
            <span className={LABEL_CLASS}>Jam (WIB)</span>
            {!canPickTime ? (
              <p className="text-[10px] text-slate-400">
                Pilih Psikolog / Terapis dan tanggal terlebih dahulu untuk
                melihat jam yang tersedia.
              </p>
            ) : windows.length === 0 ? (
              <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                {hasUnavailableEntry(availabilities, professionId, tanggal)
                  ? 'Psikolog / Terapis ini berhalangan pada tanggal tersebut.'
                  : 'Psikolog / Terapis ini tidak memiliki jadwal ketersediaan pada tanggal tersebut.'}{' '}
                Pilih tanggal atau Psikolog / Terapis lain.
              </p>
            ) : (
              <>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {windows.map((w) => (
                    <button
                      key={`${w.waktuMulai}-${w.waktuSelesai}`}
                      type="button"
                      onClick={() => {
                        setWaktuMulai(w.waktuMulai)
                        setWaktuSelesai(w.waktuSelesai)
                      }}
                      className="rounded-full border border-[#1D74F5]/40 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-1 text-[11px] font-semibold text-[#1D74F5] dark:text-blue-300"
                    >
                      Tersedia {formatTimeRangeWIB(w.waktuMulai, w.waktuSelesai)}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <input
                    type="time"
                    aria-label="Jam mulai"
                    min={earliest}
                    max={latest}
                    value={waktuMulai}
                    onChange={(e) => setWaktuMulai(e.target.value)}
                    className={FIELD_CLASS}
                  />
                  <span className="text-xs font-semibold text-slate-400">
                    s/d
                  </span>
                  <input
                    type="time"
                    aria-label="Jam selesai"
                    value={waktuSelesai}
                    min={waktuMulai && waktuMulai > earliest ? waktuMulai : earliest}
                    max={latest}
                    onChange={(e) => setWaktuSelesai(e.target.value)}
                    className={FIELD_CLASS}
                  />
                </div>
              </>
            )}
            <p className="mt-1 text-[10px] text-slate-400">
              Jam harus berada dalam jadwal ketersediaan Psikolog / Terapis
              (Senin–Sabtu, pukul 09.00–16.00 WIB).
            </p>
          </div>
        </fieldset>

        <button
          type="submit"
          disabled={isSaving}
          className="mt-5 w-full h-10 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] active:scale-[0.99] text-white text-xs font-semibold shadow-sm transition disabled:opacity-60 disabled:cursor-wait"
        >
          {isSaving ? 'Menyimpan…' : 'Simpan Jadwal Layanan'}
        </button>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400 px-3">
          Pastikan data yang dimasukkan sudah benar-benar sesuai dengan pihak
          Klien dan ketersediaan Psikolog yang ada.
        </p>
      </div>

      {existing && (
        <div className="pt-6 space-y-2.5">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => setStatusModalOpen(true)}
            className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-60"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Ubah Status Jadwal</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => navigate(`/schedule/${existing.id}/cancel`)}
            className="w-full h-10 rounded-lg bg-[#EA4335] hover:bg-red-600 active:scale-[0.99] text-white text-xs font-semibold shadow-sm transition disabled:opacity-60"
          >
            Hapus Jadwal Layanan
          </button>
        </div>
      )}

      <UpdateScheduleStatusModal
        schedule={statusModalOpen && existing ? existing : null}
        role={currentUser?.role}
        onClose={() => setStatusModalOpen(false)}
        onSuccess={(updated) =>
          navigate('/schedules', {
            state: {
              notice:
                updated.status === 'CANCELLED'
                  ? `Jadwal Klien ${updated.client.nama} berhasil dibatalkan.`
                  : `Status jadwal Klien ${updated.client.nama} diperbarui menjadi ${SCHEDULE_STATUS_META[updated.status].label}.`,
            },
          })
        }
      />
    </form>
  )
}

function ConflictList({ conflicts }: { conflicts: ScheduleConflict[] }) {
  return (
    <div>
      <p className="font-bold flex items-center gap-1.5">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        Jadwal bentrok dengan {conflicts.length} jadwal lain:
      </p>
      <ul className="mt-1.5 space-y-1.5">
        {conflicts.map((c) => (
          <li
            key={c.id}
            className="rounded-lg bg-white/70 dark:bg-red-950/40 px-2.5 py-1.5 text-[11px] leading-snug"
          >
            <span className="font-semibold">
              {formatTimeRangeWIB(c.waktuMulai, c.waktuSelesai)}
            </span>{' '}
            · Klien {c.klien}
            <br />
            {c.bentrok.includes('PSIKOLOG_TERAPIS') && (
              <span>{c.psikologTerapis} sudah terjadwal</span>
            )}
            {c.bentrok.length === 2 && <span> · </span>}
            {c.bentrok.includes('RUANGAN') && (
              <span>{c.ruangan} sudah terpakai</span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-[10px]">
        Daftar jadwal sudah diperbarui. Pilih jam, ruangan, atau psikolog lain.
      </p>
    </div>
  )
}

/** Hari-H, past, or non-SCHEDULED sessions: details are frozen; allowed status transitions remain available. */
function LockedSchedule({ schedule }: { schedule: ScheduleWithRelations }) {
  const navigate = useNavigate()
  const { currentUser } = useScheduling()
  const [modalOpen, setModalOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const allowedNext = getAllowedNextStatuses(schedule.status, currentUser?.role)

  return (
    <main className="flex-1 px-6 py-5 space-y-4 overflow-y-auto">
      <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-300 flex gap-2">
        <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <p>
          {schedule.status !== 'SCHEDULED'
            ? `Detail jadwal tidak dapat diubah karena status sesi saat ini adalah ${SCHEDULE_STATUS_META[schedule.status].label}.`
            : 'Jadwal ini jatuh pada hari ini (hari-H) atau sudah lewat, sehingga detailnya tidak dapat diubah maupun dihapus. Anda dapat memperbarui status sesi di bawah ini.'}
        </p>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <article className="rounded-2xl p-4 border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-800/90">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wide">
            Klien {schedule.client.kodeKlien}: {schedule.client.nama}
          </h3>
          <ScheduleStatusBadge status={schedule.status} />
        </div>
        <div className="mt-2 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          <p>Dengan : {schedule.profession.nama}</p>
          <p>
            Layanan : {schedule.service.namaLayanan} (
            {schedule.room.namaRuangan})
          </p>
          <p>Hari/Tanggal : {formatIndonesianFullDate(schedule.tanggal)}</p>
          <p>
            Jam : {formatTimeRangeWIB(schedule.waktuMulai, schedule.waktuSelesai)}
          </p>
          <p>Status : {SCHEDULE_STATUS_META[schedule.status].label}</p>
        </div>
      </article>

      {allowedNext.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setNotice('')
            setModalOpen(true)
          }}
          className="w-full h-10 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] active:scale-[0.99] text-white text-xs font-semibold shadow-sm transition flex items-center justify-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>
            {schedule.status === 'COMPLETED'
              ? 'Koreksi Status Sesi'
              : 'Perbarui Status Sesi'}
          </span>
        </button>
      )}

      <button
        type="button"
        onClick={() => navigate('/schedules')}
        className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold"
      >
        Kembali ke Jadwal
      </button>

      <UpdateScheduleStatusModal
        schedule={modalOpen ? schedule : null}
        role={currentUser?.role}
        onClose={() => setModalOpen(false)}
        onSuccess={(updated) => {
          setNotice(
            `Status jadwal diperbarui menjadi ${SCHEDULE_STATUS_META[updated.status].label}.`,
          )
        }}
      />
    </main>
  )
}
