import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import { useScheduling } from '../context/schedulingStore'
import { formatIndonesianFullDate } from '../services/schedulingService'

export function ScheduleFormPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditMode = Boolean(id)

  const {
    clients,
    professions,
    rooms,
    services,
    getScheduleById,
    createSchedule,
    updateSchedule,
  } = useScheduling()

  const existing = id ? getScheduleById(Number(id)) : undefined

  const [clientName, setClientName] = useState(existing?.client.nama ?? '')
  const [professionId, setProfessionId] = useState<number>(
    existing?.professionId ?? professions[0]?.id ?? 1,
  )
  const [serviceId, setServiceId] = useState<number>(
    existing?.serviceId ?? services[0]?.id ?? 1,
  )
  const [roomId, setRoomId] = useState<number>(
    existing?.roomId ?? rooms[0]?.id ?? 1,
  )
  const [tanggal, setTanggal] = useState(existing?.tanggal ?? '2027-01-09')
  const [waktuMulai, setWaktuMulai] = useState(
    existing?.waktuMulai ?? '09:41',
  )
  const [waktuSelesai, setWaktuSelesai] = useState(
    existing?.waktuSelesai ?? '10:21',
  )
  const [status, setStatus] = useState<boolean>(existing?.status ?? false)
  const [error, setError] = useState('')

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!clientName.trim()) {
      setError('Nama Klien wajib diisi.')
      return
    }
    if (!tanggal || !waktuMulai || !waktuSelesai) {
      setError('Hari/Tanggal dan Jam layanan wajib diisi.')
      return
    }
    setError('')

    const payload = {
      clientName,
      professionId,
      roomId,
      serviceId,
      tanggal,
      waktuMulai,
      waktuSelesai,
      status,
    }

    if (isEditMode && existing) {
      updateSchedule(existing.id, payload)
    } else {
      createSchedule(payload)
    }

    navigate('/schedules')
  }

  return (
    <MobileShell bgWhite>
      <MobileHeader
        title={isEditMode ? 'Pengaturan Jadwal' : 'Buat Jadwal'}
        variant="close"
        backTo={isEditMode ? '/schedules' : '/dashboard'}
      />

      <form
        onSubmit={handleSubmit}
        className="flex-1 flex flex-col justify-between px-6 py-5 overflow-y-auto"
      >
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white mb-4">
            Jadwal Layanan
          </h2>

          {error && (
            <div className="mb-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="space-y-3.5">
            {/* Nama Klien */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Nama Klien
              </label>
              <input
                type="text"
                list="bpp-client-list"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Contoh: Andi"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5]"
              />
              <datalist id="bpp-client-list">
                {clients.map((c) => (
                  <option key={c.id} value={c.nama} />
                ))}
              </datalist>
            </div>

            {/* Psikolog / Terapis */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Psikolog / Terapis
              </label>
              <select
                value={professionId}
                onChange={(e) => setProfessionId(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
              >
                {professions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama}
                  </option>
                ))}
              </select>
            </div>

            {/* Jenis Layanan (Prisma Services) */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Jenis Layanan
              </label>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.namaLayanan}
                  </option>
                ))}
              </select>
            </div>

            {/* Ruangan (Prisma Rooms) */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Ruangan
              </label>
              <select
                value={roomId}
                onChange={(e) => setRoomId(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.namaRuangan}
                  </option>
                ))}
              </select>
            </div>

            {/* Hari, Tanggal */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-medium text-slate-400">
                  Hari, Tanggal
                </label>
                {tanggal && (
                  <span className="text-[11px] font-semibold text-[#1D74F5] dark:text-blue-400">
                    {formatIndonesianFullDate(tanggal)}
                  </span>
                )}
              </div>
              <input
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
              />
            </div>

            {/* Jam (waktuMulai - waktuSelesai WIB) */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Jam (WIB)
              </label>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <input
                  type="time"
                  value={waktuMulai}
                  onChange={(e) => setWaktuMulai(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
                />
                <span className="text-xs font-semibold text-slate-400">
                  s/d
                </span>
                <input
                  type="time"
                  value={waktuSelesai}
                  onChange={(e) => setWaktuSelesai(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
                />
              </div>
            </div>

            {/* Status Sesi (Prisma Schedules.status) */}
            {isEditMode && (
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Status Layanan
                </label>
                <select
                  value={status ? 'completed' : 'pending'}
                  onChange={(e) => setStatus(e.target.value === 'completed')}
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5]"
                >
                  <option value="pending">Belum Selesai</option>
                  <option value="completed">Sudah Selesai</option>
                </select>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="mt-5 w-full h-10 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] active:scale-[0.99] text-white text-xs font-semibold shadow-sm transition"
          >
            Simpan Jadwal Layanan
          </button>

          <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400 px-3">
            Pastikan data yang dimasukkan sudah benar-benar sesuai dengan pihak
            Klien dan ketersediaan Psikolog yang ada.
          </p>
        </div>

        {/* Bottom Cancel Action (Edit Mode Only) */}
        {isEditMode && existing && (
          <div className="pt-6">
            <button
              type="button"
              onClick={() => navigate(`/schedule/${existing.id}/cancel`)}
              className="w-full h-10 rounded-lg bg-[#EA4335] hover:bg-red-600 active:scale-[0.99] text-white text-xs font-semibold shadow-sm transition"
            >
              Batalkan Jadwal Layanan
            </button>
          </div>
        )}
      </form>
    </MobileShell>
  )
}
