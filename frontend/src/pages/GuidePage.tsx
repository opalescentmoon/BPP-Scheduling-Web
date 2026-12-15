import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import { getDefaultRouteForRole, useAuth } from '../context/authStore'
import { Role } from '../types/scheduling'

type GuideItem = {
  id: number
  title: string
  content: string
  roles?: Role[]
}

const GUIDE_ITEMS: GuideItem[] = [
  {
    id: 1,
    title: 'Tentang Aplikasi',
    content:
      'Aplikasi ini dipakai BPP Consultant untuk mengatur jadwal layanan psikologi: Admin membuat jadwal, Psikolog/Terapis (Staff) mengatur ketersediaan dan melihat jadwalnya, dan Owner memantau seluruh jadwal serta riwayat perubahan.',
  },
  {
    id: 2,
    title: 'Aturan Penjadwalan',
    content:
      'Jadwal hanya dapat dibuat untuk tanggal mulai besok (H+1), Senin–Sabtu, pukul 09.00–16.00 WIB. Jadwal pada hari-H atau yang sudah lewat tidak dapat diubah maupun dibatalkan. Satu Psikolog/Terapis dan satu ruangan tidak dapat dipakai dua jadwal pada jam yang sama.',
  },
  {
    id: 3,
    title: 'Membuat Jadwal Layanan',
    roles: [Role.ADMIN],
    content:
      'Buka Buat Jadwal, lalu isi Nama Klien, pilih Psikolog/Terapis, Jenis Layanan, Ruangan, dan Tanggal. Setelah Psikolog/Terapis dan tanggal dipilih, aplikasi menampilkan jam ketersediaannya; jam layanan harus berada di dalam jam tersebut. Ruangan yang nonaktif tidak dapat dipilih. Tekan Simpan Jadwal Layanan untuk menyimpan.',
  },
  {
    id: 4,
    title: 'Mengubah, Membatalkan, dan Status Sesi',
    roles: [Role.ADMIN],
    content:
      'Pilih jadwal di kalender untuk mengubah detailnya atau menghapusnya (hanya sebelum hari-H). Status sesi dapat diperbarui menjadi Selesai, Dibatalkan, atau Tidak Hadir lewat tombol Ubah Status Jadwal. Sesi yang sudah lewat waktunya akan ditandai Selesai otomatis.',
  },
  {
    id: 5,
    title: 'Mengatur Ketersediaan',
    roles: [Role.STAFF],
    content:
      'Di menu Ketersediaan, tambahkan rentang tanggal dan jam, lalu tandai Tersedia atau Berhalangan. Admin hanya dapat menjadwalkan klien pada jam yang Anda tandai Tersedia, sehingga pastikan jadwal ini selalu diperbarui. Ketersediaan hanya bisa diatur Senin–Sabtu, pukul 09.00–16.00 WIB.',
  },
  {
    id: 6,
    title: 'Melihat Ketersediaan Psikolog/Terapis',
    roles: [Role.ADMIN, Role.OWNER],
    content:
      'Menu Ketersediaan menampilkan jadwal Tersedia dan Berhalangan seluruh Psikolog/Terapis. Data ini hanya dapat dilihat; perubahannya dilakukan oleh Psikolog/Terapis yang bersangkutan.',
  },
  {
    id: 7,
    title: 'Riwayat Layanan',
    content:
      'Menu Riwayat menampilkan sesi yang sudah selesai, dibatalkan, tidak hadir, atau sudah lewat. Gunakan filter tanggal, status, atau Psikolog/Terapis untuk mempersempit daftar.',
  },
  {
    id: 8,
    title: 'Data Master dan Staff',
    roles: [Role.ADMIN],
    content:
      'Admin dapat mengelola data ruangan, klien, layanan, dan akun Staff. Menonaktifkan ruangan atau akun membuatnya tidak bisa dipilih untuk jadwal baru, sementara riwayatnya tetap tersimpan. Perubahan data penting meminta konfirmasi kata sandi (sudo mode).',
  },
  {
    id: 9,
    title: 'Log Perubahan Jadwal',
    roles: [Role.OWNER],
    content:
      'Menu Log Perubahan mencatat siapa mengubah, membatalkan, atau memperbarui status jadwal beserta waktunya, termasuk perubahan otomatis oleh sistem.',
  },
]

export function GuidePage() {
  const { user } = useAuth()
  const [openId, setOpenId] = useState<number | null>(null)
  const items = GUIDE_ITEMS.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role)),
  )
  const homePath = user ? getDefaultRouteForRole(user.role) : '/dashboard'

  return (
    <MobileShell>
      <MobileHeader
        title="Buku Panduan"
        backTo={homePath}
        centered={false}
      />

      <main className="flex-1 px-5 py-5 space-y-3 overflow-y-auto">
        {items.map((item) => {
          const isOpen = openId === item.id
          return (
            <div
              key={item.id}
              className="bg-white dark:bg-slate-800/90 rounded-xl border border-slate-200/80 dark:border-slate-700 overflow-hidden shadow-[0_1px_4px_rgba(15,23,42,0.03)]"
            >
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? null : item.id)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left"
              >
                <span className="text-xs font-semibold text-[#1D74F5] dark:text-blue-400">
                  {item.title}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div className="px-4 pb-3.5 pt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-700/60">
                  {item.content}
                </div>
              )}
            </div>
          )
        })}
      </main>
    </MobileShell>
  )
}
