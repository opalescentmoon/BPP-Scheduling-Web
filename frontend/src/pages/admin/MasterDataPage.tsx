import {
  BriefcaseMedical,
  Building2,
  CheckCircle2,
  DoorClosed,
  DoorOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { SubmitEvent } from 'react'
import { AdminModal, ConfirmDeleteModal } from '../../components/AdminModal'
import { MobileHeader } from '../../components/MobileHeader'
import { MobileShell } from '../../components/MobileShell'
import {
  EmptyStateCard,
  ErrorBanner,
  ListSkeleton,
} from '../../components/StateCards'
import {
  useAdminClientsQuery,
  useAdminRoomsQuery,
  useAdminServicesQuery,
  useCreateClientMutation,
  useCreateRoomMutation,
  useCreateServiceMutation,
  useDeleteClientMutation,
  useDeleteRoomMutation,
  useDeleteServiceMutation,
  useUpdateClientMutation,
  useUpdateRoomMutation,
  useUpdateRoomStatusMutation,
  useUpdateServiceMutation,
} from '../../hooks/useAdminMasterData'
import { getApiErrorMessage } from '../../services/apiClient'
import type {
  AdminClient,
  AdminRoom,
  AdminService,
} from '../../types/scheduling'

type MasterTab = 'rooms' | 'clients' | 'services'
type RoomStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE'

const FIELD_CLASS =
  'w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] disabled:opacity-60'
const LABEL_CLASS = 'block text-[11px] font-medium text-slate-400 mb-1'

export function MasterDataPage() {
  const [activeTab, setActiveTab] = useState<MasterTab>('rooms')
  const [notice, setNotice] = useState('')

  const handleTabChange = (next: MasterTab) => {
    setActiveTab(next)
    setNotice('')
  }

  return (
    <MobileShell>
      <MobileHeader title="Master Data" backTo="/dashboard" />

      <main className="flex-1 px-4 py-4 space-y-4 overflow-y-auto">
        {/* Tab Selector */}
        <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-1.5 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] grid grid-cols-3 gap-1">
          {(
            [
              { id: 'rooms', label: 'Ruangan', icon: Building2 },
              { id: 'clients', label: 'Client', icon: Users },
              { id: 'services', label: 'Layanan', icon: BriefcaseMedical },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`h-9 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                  active
                    ? 'bg-[#1D74F5] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </section>

        {notice && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {activeTab === 'rooms' && <RoomsSection onNotice={setNotice} />}
        {activeTab === 'clients' && <ClientsSection onNotice={setNotice} />}
        {activeTab === 'services' && <ServicesSection onNotice={setNotice} />}
      </main>
    </MobileShell>
  )
}

// ── Rooms Tab ───────────────────────────────────────────────────────────────

function RoomsSection({ onNotice }: { onNotice: (msg: string) => void }) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<RoomStatusFilter>('ALL')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AdminRoom | null>(null)
  const [namaRuangan, setNamaRuangan] = useState('')
  const [status, setStatus] = useState(true)
  const [formError, setFormError] = useState('')

  const [deleteTarget, setDeleteTarget] = useState<AdminRoom | null>(null)
  const [deleteError, setDeleteError] = useState('')

  const queryParams = useMemo(() => {
    const params: { search?: string; status?: boolean } = {}
    if (search.trim()) params.search = search.trim()
    if (statusFilter === 'ACTIVE') params.status = true
    if (statusFilter === 'INACTIVE') params.status = false
    return params
  }, [search, statusFilter])

  const { data: rooms = [], isPending, isError, error, refetch } =
    useAdminRoomsQuery(queryParams)
  const createMutation = useCreateRoomMutation()
  const updateMutation = useUpdateRoomMutation()
  const statusMutation = useUpdateRoomStatusMutation()
  const deleteMutation = useDeleteRoomMutation()

  const isSaving = createMutation.isPending || updateMutation.isPending

  const openCreate = () => {
    setEditing(null)
    setNamaRuangan('')
    setStatus(true)
    setFormError('')
    setModalOpen(true)
  }

  const openEdit = (room: AdminRoom) => {
    setEditing(room)
    setNamaRuangan(room.namaRuangan)
    setStatus(room.status)
    setFormError('')
    setModalOpen(true)
  }

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!namaRuangan.trim()) {
      setFormError('Nama ruangan wajib diisi.')
      return
    }
    setFormError('')
    try {
      if (editing) {
        await updateMutation.mutateAsync({
          id: editing.id,
          payload: { namaRuangan: namaRuangan.trim(), status },
        })
        onNotice('Data ruangan berhasil diperbarui.')
      } else {
        await createMutation.mutateAsync({
          namaRuangan: namaRuangan.trim(),
          status,
        })
        onNotice('Ruangan baru berhasil ditambahkan.')
      }
      setModalOpen(false)
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Gagal menyimpan data ruangan.'))
    }
  }

  const handleToggleStatus = async (room: AdminRoom) => {
    onNotice('')
    try {
      await statusMutation.mutateAsync({ id: room.id, status: !room.status })
      onNotice(
        !room.status
          ? `Ruangan "${room.namaRuangan}" diaktifkan.`
          : `Ruangan "${room.namaRuangan}" dinonaktifkan.`,
      )
    } catch (err) {
      onNotice('')
      setDeleteError(getApiErrorMessage(err, 'Gagal mengubah status ruangan.'))
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleteError('')
    try {
      await deleteMutation.mutateAsync(deleteTarget.id)
      onNotice(`Ruangan "${deleteTarget.namaRuangan}" berhasil dihapus.`)
      setDeleteTarget(null)
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, 'Gagal menghapus ruangan.'))
    }
  }

  const handleDeactivateFromDelete = async () => {
    if (!deleteTarget) return
    setDeleteError('')
    try {
      await statusMutation.mutateAsync({ id: deleteTarget.id, status: false })
      onNotice(`Ruangan "${deleteTarget.namaRuangan}" berhasil dinonaktifkan.`)
      setDeleteTarget(null)
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, 'Gagal menonaktifkan ruangan.'))
    }
  }

  return (
    <div className="space-y-3.5 pb-4">
      {/* Search, Filter & Add */}
      <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama ruangan..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5]"
            />
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="h-10 px-3.5 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { value: 'ALL', label: 'Semua' },
              { value: 'ACTIVE', label: 'Aktif' },
              { value: 'INACTIVE', label: 'Nonaktif' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`h-8 rounded-lg text-[11px] font-semibold transition ${
                statusFilter === opt.value
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-[#1D74F5] dark:text-blue-300 ring-1 ring-[#1D74F5]/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {isError && (
        <ErrorBanner
          message={getApiErrorMessage(error, 'Gagal memuat data ruangan.')}
          onRetry={() => void refetch()}
        />
      )}

      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs font-bold text-slate-900 dark:text-white">
          Daftar Ruangan
        </h2>
        <span className="text-[11px] font-medium text-slate-400">
          {rooms.length} ruangan
        </span>
      </div>

      {isPending ? (
        <ListSkeleton count={3} />
      ) : rooms.length === 0 ? (
        <EmptyStateCard
          icon={<Building2 className="w-5 h-5" />}
          title="Belum ada data ruangan"
          description="Tambahkan ruangan pelayanan atau ubah filter pencarian Anda."
          actionLabel="Tambah Ruangan"
          onAction={openCreate}
        />
      ) : (
        <section className="space-y-2.5">
          {rooms.map((room) => (
            <article
              key={room.id}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    room.status
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {room.status ? (
                    <DoorOpen className="w-5 h-5" />
                  ) : (
                    <DoorClosed className="w-5 h-5" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      {room.namaRuangan}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        room.status
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                      }`}
                    >
                      {room.status ? 'Aktif / Tersedia' : 'Nonaktif'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    ID #{room.id} • {room.scheduleCount} jadwal terkait
                  </p>
                  <button
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() => void handleToggleStatus(room)}
                    className="mt-2 text-[11px] font-semibold text-[#1D74F5] dark:text-blue-400 hover:underline disabled:opacity-50"
                  >
                    {room.status ? 'Nonaktifkan ruangan' : 'Aktifkan ruangan'}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(room)}
                  aria-label={`Edit ${room.namaRuangan}`}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-[#1D74F5] hover:bg-blue-50 dark:hover:bg-blue-950/30 transition"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError('')
                    setDeleteTarget(room)
                  }}
                  aria-label={`Hapus ${room.namaRuangan}`}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      <AdminModal
        open={modalOpen}
        title={editing ? 'Edit Ruangan' : 'Tambah Ruangan'}
        subtitle="Kelola informasi dan ketersediaan ruangan pelayanan."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300"
            >
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="room-name" className={LABEL_CLASS}>
              Nama Ruangan
            </label>
            <input
              id="room-name"
              type="text"
              value={namaRuangan}
              onChange={(e) => setNamaRuangan(e.target.value)}
              placeholder="Contoh: Ruang Konsultasi 1"
              maxLength={100}
              className={FIELD_CLASS}
            />
          </div>

          <div>
            <label htmlFor="room-status" className={LABEL_CLASS}>
              Status Ruangan
            </label>
            <select
              id="room-status"
              value={status ? 'true' : 'false'}
              onChange={(e) => setStatus(e.target.value === 'true')}
              className={FIELD_CLASS}
            >
              <option value="true">Aktif / Tersedia</option>
              <option value="false">Nonaktif / Tidak Tersedia</option>
            </select>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={isSaving}
              className="flex-1 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 h-10 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] text-white text-xs font-semibold shadow-sm transition disabled:opacity-60"
            >
              {isSaving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan'}
            </button>
          </div>
        </form>
      </AdminModal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Hapus Ruangan"
        itemName={deleteTarget?.namaRuangan ?? ''}
        warningNote={
          deleteTarget && deleteTarget.scheduleCount > 0
            ? `Ruangan ini masih terikat pada ${deleteTarget.scheduleCount} jadwal/riwayat pelayanan. Anda dapat menonaktifkannya sebagai alternatif aman.`
            : undefined
        }
        errorMessage={deleteError}
        isDeleting={deleteMutation.isPending}
        onClose={() => {
          setDeleteTarget(null)
          setDeleteError('')
        }}
        onConfirm={() => void handleConfirmDelete()}
        fallbackActionLabel={
          deleteTarget?.status ? 'Nonaktifkan Ruangan Saja' : undefined
        }
        onFallbackAction={
          deleteTarget?.status ? () => void handleDeactivateFromDelete() : undefined
        }
        isFallbackPending={statusMutation.isPending}
      />
    </div>
  )
}

// ── Clients Tab ─────────────────────────────────────────────────────────────

function ClientsSection({ onNotice }: { onNotice: (msg: string) => void }) {
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AdminClient | null>(null)
  const [nama, setNama] = useState('')
  const [formError, setFormError] = useState('')

  const [deleteTarget, setDeleteTarget] = useState<AdminClient | null>(null)
  const [deleteError, setDeleteError] = useState('')

  const queryParams = useMemo(
    () => (search.trim() ? { search: search.trim() } : {}),
    [search],
  )

  const { data: clients = [], isPending, isError, error, refetch } =
    useAdminClientsQuery(queryParams)
  const createMutation = useCreateClientMutation()
  const updateMutation = useUpdateClientMutation()
  const deleteMutation = useDeleteClientMutation()

  const isSaving = createMutation.isPending || updateMutation.isPending

  const openCreate = () => {
    setEditing(null)
    setNama('')
    setFormError('')
    setModalOpen(true)
  }

  const openEdit = (client: AdminClient) => {
    setEditing(client)
    setNama(client.nama)
    setFormError('')
    setModalOpen(true)
  }

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!nama.trim()) {
      setFormError('Nama klien wajib diisi.')
      return
    }
    setFormError('')
    try {
      if (editing) {
        await updateMutation.mutateAsync({
          id: editing.id,
          payload: { nama: nama.trim() },
        })
        onNotice('Data klien berhasil diperbarui.')
      } else {
        await createMutation.mutateAsync({ nama: nama.trim() })
        onNotice('Data klien baru berhasil ditambahkan.')
      }
      setModalOpen(false)
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Gagal menyimpan data klien.'))
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleteError('')
    try {
      await deleteMutation.mutateAsync(deleteTarget.id)
      onNotice(
        `Data klien "${deleteTarget.nama}" (${deleteTarget.kodeKlien}) berhasil dihapus.`,
      )
      setDeleteTarget(null)
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, 'Gagal menghapus data klien.'))
    }
  }

  return (
    <div className="space-y-3.5 pb-4">
      <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau kode klien (#1)..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5]"
            />
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="h-10 px-3.5 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah</span>
          </button>
        </div>
      </section>

      {isError && (
        <ErrorBanner
          message={getApiErrorMessage(error, 'Gagal memuat data klien.')}
          onRetry={() => void refetch()}
        />
      )}

      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs font-bold text-slate-900 dark:text-white">
          Daftar Client
        </h2>
        <span className="text-[11px] font-medium text-slate-400">
          {clients.length} klien
        </span>
      </div>

      {isPending ? (
        <ListSkeleton count={3} />
      ) : clients.length === 0 ? (
        <EmptyStateCard
          icon={<Users className="w-5 h-5" />}
          title="Belum ada data klien"
          description="Tambahkan data klien yang menerima pelayanan di BPP Consultant."
          actionLabel="Tambah Client"
          onAction={openCreate}
        />
      ) : (
        <section className="space-y-2.5">
          {clients.map((client) => (
            <article
              key={client.id}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#1D74F5] dark:text-blue-400 font-extrabold text-sm flex items-center justify-center shrink-0">
                  {client.nama.trim().charAt(0).toUpperCase() || 'K'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {client.nama}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                      {client.kodeKlien}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {client.scheduleCount} jadwal / riwayat pelayanan
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(client)}
                  aria-label={`Edit ${client.nama}`}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-[#1D74F5] hover:bg-blue-50 dark:hover:bg-blue-950/30 transition"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError('')
                    setDeleteTarget(client)
                  }}
                  aria-label={`Hapus ${client.nama}`}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      <AdminModal
        open={modalOpen}
        title={editing ? 'Edit Data Client' : 'Tambah Data Client'}
        subtitle="Nama klien dapat sama antar pasien karena dibedakan berdasarkan kode klien."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300"
            >
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="client-name" className={LABEL_CLASS}>
              Nama Lengkap Client
            </label>
            <input
              id="client-name"
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Andi Pratama"
              maxLength={120}
              className={FIELD_CLASS}
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={isSaving}
              className="flex-1 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 h-10 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] text-white text-xs font-semibold shadow-sm transition disabled:opacity-60"
            >
              {isSaving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan'}
            </button>
          </div>
        </form>
      </AdminModal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Hapus Data Client"
        itemName={
          deleteTarget ? `${deleteTarget.nama} (${deleteTarget.kodeKlien})` : ''
        }
        warningNote={
          deleteTarget && deleteTarget.scheduleCount > 0
            ? `Client ini masih memiliki ${deleteTarget.scheduleCount} jadwal/riwayat pelayanan sehingga penghapusan akan ditolak demi menjaga integritas riwayat.`
            : undefined
        }
        errorMessage={deleteError}
        isDeleting={deleteMutation.isPending}
        onClose={() => {
          setDeleteTarget(null)
          setDeleteError('')
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}

// ── Services Tab ────────────────────────────────────────────────────────────

function ServicesSection({ onNotice }: { onNotice: (msg: string) => void }) {
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AdminService | null>(null)
  const [namaLayanan, setNamaLayanan] = useState('')
  const [deskripsi, setDeskripsi] = useState('')
  const [formError, setFormError] = useState('')

  const [deleteTarget, setDeleteTarget] = useState<AdminService | null>(null)
  const [deleteError, setDeleteError] = useState('')

  const queryParams = useMemo(
    () => (search.trim() ? { search: search.trim() } : {}),
    [search],
  )

  const { data: services = [], isPending, isError, error, refetch } =
    useAdminServicesQuery(queryParams)
  const createMutation = useCreateServiceMutation()
  const updateMutation = useUpdateServiceMutation()
  const deleteMutation = useDeleteServiceMutation()

  const isSaving = createMutation.isPending || updateMutation.isPending

  const openCreate = () => {
    setEditing(null)
    setNamaLayanan('')
    setDeskripsi('')
    setFormError('')
    setModalOpen(true)
  }

  const openEdit = (service: AdminService) => {
    setEditing(service)
    setNamaLayanan(service.namaLayanan)
    setDeskripsi(service.deskripsi)
    setFormError('')
    setModalOpen(true)
  }

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!namaLayanan.trim()) {
      setFormError('Nama jenis layanan wajib diisi.')
      return
    }
    setFormError('')
    try {
      if (editing) {
        await updateMutation.mutateAsync({
          id: editing.id,
          payload: {
            namaLayanan: namaLayanan.trim(),
            deskripsi: deskripsi.trim(),
          },
        })
        onNotice('Jenis layanan berhasil diperbarui.')
      } else {
        await createMutation.mutateAsync({
          namaLayanan: namaLayanan.trim(),
          deskripsi: deskripsi.trim(),
        })
        onNotice('Jenis layanan baru berhasil ditambahkan.')
      }
      setModalOpen(false)
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Gagal menyimpan jenis layanan.'))
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleteError('')
    try {
      await deleteMutation.mutateAsync(deleteTarget.id)
      onNotice(`Jenis layanan "${deleteTarget.namaLayanan}" berhasil dihapus.`)
      setDeleteTarget(null)
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, 'Gagal menghapus jenis layanan.'))
    }
  }

  return (
    <div className="space-y-3.5 pb-4">
      <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau deskripsi layanan..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5]"
            />
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="h-10 px-3.5 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah</span>
          </button>
        </div>
      </section>

      {isError && (
        <ErrorBanner
          message={getApiErrorMessage(error, 'Gagal memuat jenis layanan.')}
          onRetry={() => void refetch()}
        />
      )}

      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs font-bold text-slate-900 dark:text-white">
          Daftar Jenis Layanan
        </h2>
        <span className="text-[11px] font-medium text-slate-400">
          {services.length} layanan
        </span>
      </div>

      {isPending ? (
        <ListSkeleton count={3} />
      ) : services.length === 0 ? (
        <EmptyStateCard
          icon={<BriefcaseMedical className="w-5 h-5" />}
          title="Belum ada jenis layanan"
          description="Tambahkan jenis layanan terapi atau konsultasi psikologi yang tersedia."
          actionLabel="Tambah Layanan"
          onAction={openCreate}
        />
      ) : (
        <section className="space-y-2.5">
          {services.map((service) => (
            <article
              key={service.id}
              className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                  <BriefcaseMedical className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    {service.namaLayanan}
                  </h3>
                  {service.deskripsi ? (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {service.deskripsi}
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-400 italic mt-0.5">
                      Tidak ada deskripsi
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-1">
                    {service.scheduleCount} jadwal terkait
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(service)}
                  aria-label={`Edit ${service.namaLayanan}`}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-[#1D74F5] hover:bg-blue-50 dark:hover:bg-blue-950/30 transition"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError('')
                    setDeleteTarget(service)
                  }}
                  aria-label={`Hapus ${service.namaLayanan}`}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      <AdminModal
        open={modalOpen}
        title={editing ? 'Edit Jenis Layanan' : 'Tambah Jenis Layanan'}
        subtitle="Kelola jenis layanan konsultasi atau terapi yang ditawarkan."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300"
            >
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="service-name" className={LABEL_CLASS}>
              Nama Jenis Layanan
            </label>
            <input
              id="service-name"
              type="text"
              value={namaLayanan}
              onChange={(e) => setNamaLayanan(e.target.value)}
              placeholder="Contoh: Konsultasi Psikologi Anak"
              maxLength={120}
              className={FIELD_CLASS}
            />
          </div>

          <div>
            <label htmlFor="service-desc" className={LABEL_CLASS}>
              Deskripsi Singkat (Opsional)
            </label>
            <textarea
              id="service-desc"
              rows={3}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Jelaskan cakupan atau keterangan singkat layanan..."
              maxLength={2000}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] resize-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={isSaving}
              className="flex-1 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 h-10 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] text-white text-xs font-semibold shadow-sm transition disabled:opacity-60"
            >
              {isSaving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan'}
            </button>
          </div>
        </form>
      </AdminModal>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Hapus Jenis Layanan"
        itemName={deleteTarget?.namaLayanan ?? ''}
        warningNote={
          deleteTarget && deleteTarget.scheduleCount > 0
            ? `Layanan ini masih terikat pada ${deleteTarget.scheduleCount} jadwal/riwayat pelayanan sehingga penghapusan akan ditolak.`
            : undefined
        }
        errorMessage={deleteError}
        isDeleting={deleteMutation.isPending}
        onClose={() => {
          setDeleteTarget(null)
          setDeleteError('')
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
