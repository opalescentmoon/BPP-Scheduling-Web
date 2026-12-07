import { CalendarOff, Download } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { MobileShell } from '../components/MobileShell'
// import { useScheduling } from '../context/schedulingStore'
// import {
  // formatIndonesianFullDate,
  // formatTimeRangeWIB,
// } from '../services/schedulingService'

export function CancelSuccessPage() {
  const navigate = useNavigate()
  // const { lastCancelledSchedule } = useScheduling()

  // const handleDownloadProof = () => {
    // const lines = [
      // 'BUKTI PEMBATALAN JADWAL LAYANAN - BPP CONSULTANT',
      // 'Bahana Psikologi Pelangi',
      // '================================================',
      // lastCancelledSchedule
        // ? `Klien            : ${lastCancelledSchedule.client.kodeKlien} - ${lastCancelledSchedule.client.nama}`
        // : 'Klien            : -',
      // lastCancelledSchedule
        // ? `Psikolog/Terapis : ${lastCancelledSchedule.profession.nama}`
        // : 'Psikolog/Terapis : -',
      // lastCancelledSchedule
        // ? `Jenis Layanan    : ${lastCancelledSchedule.service.namaLayanan}`
        // : 'Jenis Layanan    : -',
      // lastCancelledSchedule
        // ? `Ruangan          : ${lastCancelledSchedule.room.namaRuangan}`
        // : 'Ruangan          : -',
      // lastCancelledSchedule
        // ? `Jadwal Semula    : ${formatIndonesianFullDate(lastCancelledSchedule.tanggal)} (${formatTimeRangeWIB(lastCancelledSchedule.waktuMulai, lastCancelledSchedule.waktuSelesai)})`
        // : 'Jadwal Semula    : -',
      // 'Status           : DIBATALKAN',
    // ]

    // const blob = new Blob([lines.join('\n')], {
      // type: 'text/plain;charset=utf-8',
    // })
    // const url = URL.createObjectURL(blob)
    // const link = document.createElement('a')
    // link.href = url
    // link.download = `bukti-pembatalan-jadwal-bpp.txt`
    // link.click()
    // URL.revokeObjectURL(url)
  // }

  return (
    <MobileShell bgWhite>
      <main className="flex-1 px-7 py-12 flex flex-col items-center justify-between text-center">
        <div className="flex-1 flex flex-col items-center justify-center">
          <div className="w-20 h-20 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-500 flex items-center justify-center mb-5">
            <CalendarOff className="w-10 h-10 stroke-[1.75]" />
          </div>

          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Jadwal Dibatalkan
          </h1>
          <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-400">
            Jadwal Anda sudah berhasil dibatalkan.
          </p>
        </div>

        <div className="w-full space-y-2.5 pb-4">
          <button
            type="button"
            // onClick={handleDownloadProof}
            className="w-full h-10 rounded-lg border border-[#1D74F5] text-[#1D74F5] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Bukti Pembatalan</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="w-full h-10 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] text-white text-xs font-semibold shadow-sm transition"
          >
            Kembali ke Dashboard
          </button>
        </div>
      </main>
    </MobileShell>
  )
}
