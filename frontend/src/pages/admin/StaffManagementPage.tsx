import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  UserX,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { SubmitEvent } from 'react'
import { AdminModal, ConfirmDeleteModal } from '../../components/AdminModal'
import { MobileHeader } from '../../components/MobileHeader'
import { MobileShell } from '../../components/MobileShell'
import {
  EmptyStateCard,
  ErrorBanner,
  ListSkeleton,
} from '../../components/StateCards'
import { SudoPasswordModal } from '../../components/SudoPasswordModal'
import {
  BIDANG_KEAHLIAN_BY_PROFESI,
  BIDANG_KEAHLIAN_LABELS,
  JENIS_PROFESI_LABELS,
  REGISTRABLE_PROFESI,
  type RegistrableProfesi,
} from '../../constants/professionLabels'
import { useAuth } from '../../context/authStore'
import {
  useAdminStaffEditQuery,
  useAdminStaffQuery,
  useAnonymizeStaffMutation,
  useCreateStaffMutation,
  useDeleteStaffMutation,
  useUpdateStaffMutation,
} from '../../hooks/useAdminMasterData'
import { isStaffHasHistoryError } from '../../services/adminMasterApi'
import { getApiErrorMessage } from '../../services/apiClient'
import {
  clearStoredSudoSession,
  getSensitiveFieldsInUpdatePayload,
  getStoredSudoSession,
  isSudoRequiredError,
  isSudoSessionActive,
  verifyAdminSudo,
} from '../../services/sudoService'
import type {
  AdminStaff,
  AdminStaffDetail,
  AdminStaffStatusFilter,
  CreateStaffPayload,
  Keahlian,
  UpdateStaffPayload,
} from '../../types/scheduling'

type ProfesiFilter = 'ALL' | 'PSIKOLOG' | 'TERAPIS'
type StatusFilter = 'ALL' | AdminStaffStatusFilter

const FIELD_CLASS =
  'w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] disabled:opacity-60'
const LABEL_CLASS = 'block text-[11px] font-medium text-slate-400 mb-1'

function hasStaffHistory(staff: AdminStaff): boolean {
  return (
    staff.scheduleCount > 0 ||
    staff.availabilityCount > 0 ||
    staff.logCount > 0
  )
}

function getInitialProfession(detail: AdminStaffDetail | null): {
  jenisProfesi: RegistrableProfesi
  bidangKeahlian: Keahlian
} {
  const prof: RegistrableProfesi =
    detail?.profession?.jenisProfesi === 'TERAPIS' ? 'TERAPIS' : 'PSIKOLOG'
  const allowed = BIDANG_KEAHLIAN_BY_PROFESI[prof]
  const keahlian =
    detail?.profession?.bidangKeahlian &&
    allowed.includes(detail.profession.bidangKeahlian)
      ? detail.profession.bidangKeahlian
      : allowed[0]
  return { jenisProfesi: prof, bidangKeahlian: keahlian }
}

interface StaffFormProps {
  initialDetail: AdminStaffDetail | null
  isSaving: boolean
  externalError?: string
  onClearExternalError?: () => void
  onCancel: () => void
  onSubmitCreate: (payload: CreateStaffPayload) => Promise<void>
  onSubmitUpdate: (
    id: number,
    payload: UpdateStaffPayload,
    staffName: string,
  ) => Promise<void>
}

function SensitiveBadge() {
  return (
    <span className="inline-flex items-center gap-0.5 ml-1 px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 text-[9px] font-bold uppercase tracking-wide">
      <Lock className="w-2.5 h-2.5" />
      Sensitif
    </span>
  )
}

function StaffStatusBadge({ staff }: { staff: AdminStaff }) {
  if (staff.anonymizedAt) {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
        Dianonimisasi
      </span>
    )
  }
  if (staff.isActive) {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
        Aktif
      </span>
    )
  }
  return (
    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
      Nonaktif
    </span>
  )
}

function StaffForm({
  initialDetail,
  isSaving,
  externalError = '',
  onClearExternalError,
  onCancel,
  onSubmitCreate,
  onSubmitUpdate,
}: StaffFormProps) {
  const isEditing = initialDetail !== null
  const initialProf = getInitialProfession(initialDetail)

  const [nama, setNama] = useState(initialDetail?.nama ?? '')
  const [username, setUsername] = useState(initialDetail?.username ?? '')
  const [nik, setNik] = useState(initialDetail?.nik ?? '')
  const [email, setEmail] = useState(initialDetail?.email ?? '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [jenisProfesi, setJenisProfesi] = useState<RegistrableProfesi>(
    initialProf.jenisProfesi,
  )
  const [bidangKeahlian, setBidangKeahlian] = useState<Keahlian>(
    initialProf.bidangKeahlian,
  )
  const [isActive, setIsActive] = useState(initialDetail?.isActive ?? true)
  const [formError, setFormError] = useState('')

  const allowedKeahlian = BIDANG_KEAHLIAN_BY_PROFESI[jenisProfesi]

  const handleProfesiChange = (next: RegistrableProfesi) => {
    setJenisProfesi(next)
    const allowed = BIDANG_KEAHLIAN_BY_PROFESI[next]
    if (!allowed.includes(bidangKeahlian)) {
      setBidangKeahlian(allowed[0])
    }
  }

  const validateForm = (): string | null => {
    if (!nama.trim()) return 'Nama lengkap wajib diisi.'
    if (username.trim().length < 3) return 'Username minimal 3 karakter.'
    if (!/^\d{16}$/.test(nik.trim())) return 'NIK harus terdiri dari 16 digit angka.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Format email tidak valid.'
    }
    if (!isEditing && password.length < 8) {
      return 'Password akun baru minimal 8 karakter.'
    }
    return null
  }

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    const problem = validateForm()
    if (problem) {
      setFormError(problem)
      return
    }
    setFormError('')
    onClearExternalError?.()

    const trimmedNama = nama.trim()
    const trimmedUsername = username.trim()
    const trimmedNik = nik.trim()
    const normalizedEmail = email.trim().toLowerCase()

    try {
      if (initialDetail) {
        const diff: UpdateStaffPayload = {}
        if (trimmedNama !== initialDetail.nama) {
          diff.nama = trimmedNama
        }
        if (trimmedUsername !== initialDetail.username) {
          diff.username = trimmedUsername
        }
        if (trimmedNik !== (initialDetail.nik ?? '')) {
          diff.nik = trimmedNik
        }
        if (normalizedEmail !== initialDetail.email.trim().toLowerCase()) {
          diff.email = normalizedEmail
        }
        if (
          !initialDetail.profession ||
          jenisProfesi !== initialProf.jenisProfesi
        ) {
          diff.jenisProfesi = jenisProfesi
        }
        if (
          !initialDetail.profession ||
          bidangKeahlian !== initialProf.bidangKeahlian
        ) {
          diff.bidangKeahlian = bidangKeahlian
        }
        if (isActive !== initialDetail.isActive) {
          diff.isActive = isActive
        }

        if (Object.keys(diff).length === 0) {
          setFormError('Tidak ada perubahan data untuk disimpan.')
          return
        }

        await onSubmitUpdate(initialDetail.id, diff, trimmedNama)
      } else {
        await onSubmitCreate({
          nama: trimmedNama,
          username: trimmedUsername,
          nik: trimmedNik,
          email: normalizedEmail,
          password,
          jenisProfesi,
          bidangKeahlian,
        })
      }
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Gagal menyimpan data staff.'))
    }
  }

  const visibleError = formError || externalError

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
      {visibleError && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300"
        >
          {visibleError}
        </div>
      )}

      <div>
        <label htmlFor="staff-nama" className={LABEL_CLASS}>
          Nama Lengkap
        </label>
        <input
          id="staff-nama"
          type="text"
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          placeholder="Contoh: dr. Siti Rahma, M.Psi"
          maxLength={100}
          className={FIELD_CLASS}
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label htmlFor="staff-username" className={LABEL_CLASS}>
            Username
            {isEditing && <SensitiveBadge />}
          </label>
          <input
            id="staff-username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="siti_rahma"
            maxLength={50}
            className={FIELD_CLASS}
          />
        </div>

        <div>
          <label htmlFor="staff-nik" className={LABEL_CLASS}>
            NIK (16 Digit)
            {isEditing && <SensitiveBadge />}
          </label>
          <input
            id="staff-nik"
            type="text"
            inputMode="numeric"
            value={nik}
            onChange={(e) =>
              setNik(e.target.value.replace(/\D/g, '').slice(0, 16))
            }
            placeholder="3201012345678901"
            maxLength={16}
            className={FIELD_CLASS}
          />
        </div>
      </div>

      <div>
        <label htmlFor="staff-email" className={LABEL_CLASS}>
          Email
          {isEditing && <SensitiveBadge />}
        </label>
        <input
          id="staff-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nama@bppconsultant.id"
          maxLength={255}
          className={FIELD_CLASS}
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label htmlFor="staff-profesi" className={LABEL_CLASS}>
            Jenis Profesi
          </label>
          <select
            id="staff-profesi"
            value={jenisProfesi}
            onChange={(e) =>
              handleProfesiChange(e.target.value as RegistrableProfesi)
            }
            className={FIELD_CLASS}
          >
            {REGISTRABLE_PROFESI.map((p) => (
              <option key={p} value={p}>
                {JENIS_PROFESI_LABELS[p]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="staff-keahlian" className={LABEL_CLASS}>
            Bidang Keahlian
          </label>
          <select
            id="staff-keahlian"
            value={bidangKeahlian}
            onChange={(e) => setBidangKeahlian(e.target.value as Keahlian)}
            className={FIELD_CLASS}
          >
            {allowedKeahlian.map((k) => (
              <option key={k} value={k}>
                {BIDANG_KEAHLIAN_LABELS[k]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isEditing && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                Status Akun
                <SensitiveBadge />
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {isActive
                  ? 'Aktif — dapat login dan dipilih untuk jadwal baru.'
                  : 'Nonaktif — akses login dicabut instan, riwayat tetap terjaga.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              aria-label="Status Aktif Akun"
              onClick={() => setIsActive((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                isActive ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ${
                  isActive ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          {!isActive && initialDetail.upcomingScheduleCount > 0 && (
            <p className="text-[10px] text-amber-700 dark:text-amber-300">
              Peringatan: staff ini masih memiliki{' '}
              {initialDetail.upcomingScheduleCount} jadwal aktif mendatang.
              Pindahkan atau batalkan jadwal tersebut terlebih dahulu sebelum
              menonaktifkan akun.
            </p>
          )}
        </div>
      )}

      {!isEditing && (
        <div>
          <label htmlFor="staff-password" className={LABEL_CLASS}>
            Password Akun
          </label>
          <div className="relative">
            <input
              id="staff-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              maxLength={100}
              className={`${FIELD_CLASS} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword ? 'Sembunyikan password' : 'Tampilkan password'
              }
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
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
          {isSaving
            ? 'Menyimpan...'
            : isEditing
              ? 'Simpan Perubahan'
              : 'Tambah Staff'}
        </button>
      </div>
    </form>
  )
}

type PendingSudoAction =
  | {
      type: 'update'
      source: 'edit' | 'status'
      id: number
      payload: UpdateStaffPayload
      staffName: string
      sensitiveFields: string[]
      attempt: number
    }
  | {
      type: 'anonymize'
      id: number
      staffName: string
      sensitiveFields: string[]
      attempt: number
    }

export function StaffManagementPage() {
  const { user } = useAuth()
  const [search, setSearch] = useState('')
  const [profesiFilter, setProfesiFilter] = useState<ProfesiFilter>('ALL')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [notice, setNotice] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AdminStaff | null>(null)
  const [editExternalError, setEditExternalError] = useState('')

  const [sudoSession, setSudoSession] = useState<{
    userId: number
    expiresAtMs: number
  } | null>(() => {
    const stored = getStoredSudoSession(user?.id)
    return stored
      ? { userId: stored.userId, expiresAtMs: stored.expiresAtMs }
      : null
  })
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [pendingSudo, setPendingSudo] = useState<PendingSudoAction | null>(null)
  const [sudoError, setSudoError] = useState('')
  const [isVerifyingSudo, setIsVerifyingSudo] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<AdminStaff | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleteCanFallbackDeactivate, setDeleteCanFallbackDeactivate] =
    useState(false)

  const [statusTarget, setStatusTarget] = useState<{
    staff: AdminStaff
    nextActive: boolean
    fromDeleteAttempt?: boolean
  } | null>(null)
  const [statusModalError, setStatusModalError] = useState('')

  const [anonymizeTarget, setAnonymizeTarget] = useState<AdminStaff | null>(null)
  const [anonymizeError, setAnonymizeError] = useState('')

  const activeSudoExpiresAtMs =
    sudoSession &&
    user &&
    sudoSession.userId === user.id &&
    sudoSession.expiresAtMs > nowMs
      ? sudoSession.expiresAtMs
      : null

  useEffect(() => {
    if (!activeSudoExpiresAtMs) return
    const remainingMs = Math.max(0, activeSudoExpiresAtMs - Date.now())
    const expireTimer = window.setTimeout(() => {
      clearStoredSudoSession()
      setSudoSession(null)
      setNowMs(Date.now())
    }, remainingMs)
    const tickInterval = window.setInterval(() => {
      setNowMs(Date.now())
    }, 15_000)
    return () => {
      window.clearTimeout(expireTimer)
      window.clearInterval(tickInterval)
    }
  }, [activeSudoExpiresAtMs])

  const sudoRemainingMinutes = activeSudoExpiresAtMs
    ? Math.max(1, Math.ceil((activeSudoExpiresAtMs - nowMs) / 60_000))
    : null

  const queryParams = useMemo(() => {
    const params: {
      search?: string
      jenisProfesi?: 'PSIKOLOG' | 'TERAPIS'
      status?: AdminStaffStatusFilter
    } = {}
    if (search.trim()) params.search = search.trim()
    if (profesiFilter !== 'ALL') params.jenisProfesi = profesiFilter
    if (statusFilter !== 'ALL') params.status = statusFilter
    return params
  }, [search, profesiFilter, statusFilter])

  const { data: staffList = [], isPending, isError, error, refetch } =
    useAdminStaffQuery(queryParams)
  const editDetailQuery = useAdminStaffEditQuery(
    modalOpen && editing ? editing.id : null,
  )
  const createMutation = useCreateStaffMutation()
  const updateMutation = useUpdateStaffMutation()
  const deleteMutation = useDeleteStaffMutation()
  const anonymizeMutation = useAnonymizeStaffMutation()

  const isSaving = createMutation.isPending || updateMutation.isPending

  const closeModal = () => {
    if (pendingSudo) return
    setModalOpen(false)
    setEditing(null)
    setEditExternalError('')
  }

  const openCreate = () => {
    setEditing(null)
    setEditExternalError('')
    setModalOpen(true)
  }

  const openEdit = (staff: AdminStaff) => {
    if (staff.anonymizedAt) return
    setEditing(staff)
    setEditExternalError('')
    setModalOpen(true)
  }

  const openDeleteOrDeactivate = (staff: AdminStaff) => {
    setNotice('')
    if (hasStaffHistory(staff)) {
      setStatusModalError('')
      setStatusTarget({
        staff,
        nextActive: false,
        fromDeleteAttempt: true,
      })
      return
    }
    setDeleteError('')
    setDeleteCanFallbackDeactivate(false)
    setDeleteTarget(staff)
  }

  const openStatusToggle = (staff: AdminStaff, nextActive: boolean) => {
    setNotice('')
    setStatusModalError('')
    setStatusTarget({ staff, nextActive })
  }

  const openAnonymize = (staff: AdminStaff) => {
    setNotice('')
    setAnonymizeError('')
    setAnonymizeTarget(staff)
  }

  const handleCreate = async (payload: CreateStaffPayload) => {
    await createMutation.mutateAsync(payload)
    setNotice(`Akun staff "${payload.nama}" berhasil ditambahkan.`)
    setModalOpen(false)
    setEditing(null)
  }

  const handleUpdate = async (
    id: number,
    payload: UpdateStaffPayload,
    staffName: string,
  ) => {
    const sensitiveFields = getSensitiveFieldsInUpdatePayload(payload)
    if (sensitiveFields.length > 0 && !isSudoSessionActive(user?.id)) {
      setSudoSession(null)
      setSudoError('')
      setPendingSudo({
        type: 'update',
        source: 'edit',
        id,
        payload,
        staffName,
        sensitiveFields,
        attempt: Date.now(),
      })
      return
    }

    try {
      await updateMutation.mutateAsync({ id, payload })
      setNotice(
        payload.isActive === false
          ? `Akun "${staffName || editing?.nama || ''}" berhasil dinonaktifkan dan sesi aktifnya dicabut.`
          : `Data staff "${staffName || editing?.nama || ''}" berhasil diperbarui.`,
      )
      setModalOpen(false)
      setEditing(null)
      setEditExternalError('')
    } catch (err) {
      if (isSudoRequiredError(err)) {
        clearStoredSudoSession()
        setSudoSession(null)
        setSudoError('')
        setPendingSudo({
          type: 'update',
          source: 'edit',
          id,
          payload,
          staffName,
          sensitiveFields:
            sensitiveFields.length > 0 ? sensitiveFields : ['isActive'],
          attempt: Date.now(),
        })
        return
      }
      throw err
    }
  }

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return
    const { staff, nextActive } = statusTarget
    setStatusModalError('')

    const payload: UpdateStaffPayload = { isActive: nextActive }
    if (!isSudoSessionActive(user?.id)) {
      setSudoSession(null)
      setSudoError('')
      setPendingSudo({
        type: 'update',
        source: 'status',
        id: staff.id,
        payload,
        staffName: staff.nama,
        sensitiveFields: ['isActive'],
        attempt: Date.now(),
      })
      return
    }

    try {
      await updateMutation.mutateAsync({ id: staff.id, payload })
      setNotice(
        nextActive
          ? `Akun staff "${staff.nama}" berhasil diaktifkan kembali.`
          : `Akun staff "${staff.nama}" berhasil dinonaktifkan dan seluruh sesi aktifnya telah dicabut.`,
      )
      setStatusTarget(null)
    } catch (err) {
      if (isSudoRequiredError(err)) {
        clearStoredSudoSession()
        setSudoSession(null)
        setSudoError('')
        setPendingSudo({
          type: 'update',
          source: 'status',
          id: staff.id,
          payload,
          staffName: staff.nama,
          sensitiveFields: ['isActive'],
          attempt: Date.now(),
        })
        return
      }
      setStatusModalError(
        getApiErrorMessage(
          err,
          nextActive
            ? 'Gagal mengaktifkan akun staff.'
            : 'Gagal menonaktifkan akun staff.',
        ),
      )
    }
  }

  const handleConfirmAnonymize = async () => {
    if (!anonymizeTarget) return
    setAnonymizeError('')

    if (!isSudoSessionActive(user?.id)) {
      setSudoSession(null)
      setSudoError('')
      setPendingSudo({
        type: 'anonymize',
        id: anonymizeTarget.id,
        staffName: anonymizeTarget.nama,
        sensitiveFields: ['anonymize'],
        attempt: Date.now(),
      })
      return
    }

    try {
      await anonymizeMutation.mutateAsync(anonymizeTarget.id)
      setNotice(
        `Data pribadi akun "${anonymizeTarget.nama}" berhasil dianonimisasi tanpa menghapus catatan historis.`,
      )
      setAnonymizeTarget(null)
    } catch (err) {
      if (isSudoRequiredError(err)) {
        clearStoredSudoSession()
        setSudoSession(null)
        setSudoError('')
        setPendingSudo({
          type: 'anonymize',
          id: anonymizeTarget.id,
          staffName: anonymizeTarget.nama,
          sensitiveFields: ['anonymize'],
          attempt: Date.now(),
        })
        return
      }
      setAnonymizeError(
        getApiErrorMessage(err, 'Gagal menganonimisasi data pribadi staff.'),
      )
    }
  }

  const handleConfirmSudo = async (password: string) => {
    if (!pendingSudo || !user) return
    setSudoError('')
    setIsVerifyingSudo(true)

    try {
      const session = await verifyAdminSudo(password, user.id)
      setNowMs(Date.now())
      setSudoSession({
        userId: session.userId,
        expiresAtMs: session.expiresAtMs,
      })
    } catch (err) {
      setSudoError(
        getApiErrorMessage(err, 'Password Admin saat ini tidak valid.'),
      )
      setIsVerifyingSudo(false)
      return
    }

    try {
      if (pendingSudo.type === 'anonymize') {
        await anonymizeMutation.mutateAsync(pendingSudo.id)
        setNotice(
          `Data pribadi akun "${pendingSudo.staffName}" berhasil dianonimisasi (Sudo Mode aktif 15 menit).`,
        )
        setPendingSudo(null)
        setAnonymizeTarget(null)
        setAnonymizeError('')
      } else {
        await updateMutation.mutateAsync({
          id: pendingSudo.id,
          payload: pendingSudo.payload,
        })
        setNotice(
          pendingSudo.payload.isActive === false
            ? `Akun "${pendingSudo.staffName}" berhasil dinonaktifkan dan seluruh sesi aktifnya dicabut (Sudo Mode aktif 15 menit).`
            : pendingSudo.payload.isActive === true &&
                pendingSudo.source === 'status'
              ? `Akun "${pendingSudo.staffName}" berhasil diaktifkan kembali (Sudo Mode aktif 15 menit).`
              : `Perubahan sensitif pada "${pendingSudo.staffName}" berhasil disimpan (Sudo Mode aktif 15 menit).`,
        )
        setPendingSudo(null)
        if (pendingSudo.source === 'edit') {
          setModalOpen(false)
          setEditing(null)
          setEditExternalError('')
        } else {
          setStatusTarget(null)
          setStatusModalError('')
        }
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Gagal memproses aksi sensitif.')
      setPendingSudo(null)
      if (pendingSudo.type === 'anonymize') {
        setAnonymizeError(msg)
      } else if (pendingSudo.source === 'status') {
        setStatusModalError(msg)
      } else {
        setEditExternalError(msg)
      }
    } finally {
      setIsVerifyingSudo(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleteError('')
    setDeleteCanFallbackDeactivate(false)
    try {
      await deleteMutation.mutateAsync(deleteTarget.id)
      setNotice(`Akun staff "${deleteTarget.nama}" berhasil dihapus permanen.`)
      setDeleteTarget(null)
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, 'Gagal menghapus data staff.'))
      if (isStaffHasHistoryError(err) && deleteTarget.isActive) {
        setDeleteCanFallbackDeactivate(true)
      }
    }
  }

  const handleFallbackFromDeleteToDeactivate = () => {
    if (!deleteTarget) return
    const target = deleteTarget
    setDeleteTarget(null)
    setDeleteError('')
    setDeleteCanFallbackDeactivate(false)
    setStatusModalError('')
    setStatusTarget({
      staff: target,
      nextActive: false,
      fromDeleteAttempt: true,
    })
  }

  return (
    <MobileShell>
      <MobileHeader title="Manajemen Data Staff" backTo="/dashboard" />

      <main className="flex-1 px-4 py-4 space-y-4 overflow-y-auto">
        {notice && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {sudoRemainingMinutes !== null && (
          <div className="rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900 px-3.5 py-2.5 text-xs text-[#1D74F5] dark:text-blue-300 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span className="font-medium">
              Sudo Mode aktif • tersisa ~{sudoRemainingMinutes} menit untuk perubahan sensitif
            </span>
          </div>
        )}

        {/* Search, Filter Profesi, Filter Status & Add */}
        <section className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, username, profesi..."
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
                { value: 'ALL', label: 'Semua Profesi' },
                { value: 'PSIKOLOG', label: 'Psikolog' },
                { value: 'TERAPIS', label: 'Terapis' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setProfesiFilter(opt.value)}
                className={`h-8 rounded-lg text-[11px] font-semibold transition ${
                  profesiFilter === opt.value
                    ? 'bg-[#1D74F5] text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { value: 'ALL', label: 'Semua Status' },
                { value: 'ACTIVE', label: 'Aktif' },
                { value: 'INACTIVE', label: 'Nonaktif' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`h-7 rounded-lg text-[11px] font-semibold transition ${
                  statusFilter === opt.value
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-xs'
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
            message={getApiErrorMessage(error, 'Gagal memuat daftar staff.')}
            onRetry={() => void refetch()}
          />
        )}

        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold text-slate-900 dark:text-white">
            Daftar Psikolog &amp; Terapis
          </h2>
          <span className="text-[11px] font-medium text-slate-400">
            {staffList.length} staff
          </span>
        </div>

        {isPending ? (
          <ListSkeleton count={3} />
        ) : staffList.length === 0 ? (
          <EmptyStateCard
            icon={<UserCog className="w-5 h-5" />}
            title="Belum ada data staff"
            description="Tambahkan akun Psikolog atau Terapis, atau ubah filter pencarian Anda."
            actionLabel="Tambah Staff"
            onAction={openCreate}
          />
        ) : (
          <section className="space-y-3 pb-4">
            {staffList.map((staff) => {
              const prof = staff.profession
              const isPsikolog = prof?.jenisProfesi === 'PSIKOLOG'
              const isAnonymized = Boolean(staff.anonymizedAt)
              const hasHistory = hasStaffHistory(staff)

              return (
                <article
                  key={staff.id}
                  className={`bg-white dark:bg-slate-800/90 rounded-2xl p-4 border shadow-[0_2px_10px_rgba(15,23,42,0.03)] space-y-2.5 ${
                    staff.isActive
                      ? 'border-slate-100 dark:border-slate-800'
                      : 'border-amber-200/70 dark:border-amber-900/50 bg-slate-50/70 dark:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div
                        className={`w-10 h-10 rounded-full font-extrabold text-sm flex items-center justify-center shrink-0 ${
                          !staff.isActive
                            ? 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                            : isPsikolog
                              ? 'bg-blue-50 dark:bg-blue-950/60 text-[#1D74F5] dark:text-blue-400'
                              : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {staff.nama.trim().charAt(0).toUpperCase() || 'S'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                            {staff.nama}
                          </h3>
                          <StaffStatusBadge staff={staff} />
                          {prof && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                isPsikolog
                                  ? 'bg-blue-50 dark:bg-blue-950/60 text-[#1D74F5] dark:text-blue-300'
                                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {JENIS_PROFESI_LABELS[prof.jenisProfesi]}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          @{staff.username}
                          {prof?.bidangKeahlian
                            ? ` • ${BIDANG_KEAHLIAN_LABELS[prof.bidangKeahlian]}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    {!isAnonymized && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(staff)}
                          aria-label={`Edit ${staff.nama}`}
                          title="Edit Data Staff"
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-[#1D74F5] hover:bg-blue-50 dark:hover:bg-blue-950/30 transition"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {staff.isActive ? (
                          <button
                            type="button"
                            onClick={() => openStatusToggle(staff, false)}
                            aria-label={`Nonaktifkan ${staff.nama}`}
                            title="Nonaktifkan Akun"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition"
                          >
                            <UserX className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openStatusToggle(staff, true)}
                            aria-label={`Aktifkan ${staff.nama}`}
                            title="Aktifkan Kembali"
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition"
                          >
                            <UserCheck className="w-4 h-4" />
                          </button>
                        )}
                        {(!hasHistory || staff.isActive) && (
                          <button
                            type="button"
                            onClick={() => openDeleteOrDeactivate(staff)}
                            aria-label={
                              hasHistory
                                ? `Nonaktifkan ${staff.nama}`
                                : `Hapus ${staff.nama}`
                            }
                            title={
                              hasHistory
                                ? 'Memiliki riwayat — nonaktifkan akun'
                                : 'Hapus Permanen'
                            }
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-700/70 grid grid-cols-1 gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Email</span>
                      <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                        {staff.email}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Relasi Riwayat</span>
                      <span className="font-medium text-slate-600 dark:text-slate-300 text-right">
                        {staff.scheduleCount} jadwal • {staff.availabilityCount}{' '}
                        ketersediaan • {staff.logCount} log
                      </span>
                    </div>
                    {staff.upcomingScheduleCount > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Jadwal Mendatang</span>
                        <span className="font-semibold text-amber-600 dark:text-amber-400">
                          {staff.upcomingScheduleCount} sesi aktif
                        </span>
                      </div>
                    )}
                  </div>

                  {!staff.isActive && !isAnonymized && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400">
                        Hak penghapusan data pribadi (Right to Erasure)
                      </span>
                      <button
                        type="button"
                        onClick={() => openAnonymize(staff)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-red-50 dark:bg-slate-700 dark:hover:bg-red-950/40 text-[10px] font-semibold text-slate-600 hover:text-red-600 dark:text-slate-200 dark:hover:text-red-300 transition shrink-0"
                      >
                        <ShieldAlert className="w-3 h-3" />
                        <span>Anonimisasi PII</span>
                      </button>
                    </div>
                  )}
                </article>
              )
            })}
          </section>
        )}
      </main>

      {/* Modal Tambah / Edit Staff */}
      <AdminModal
        open={modalOpen}
        title={editing ? 'Edit Data Staff' : 'Tambah Akun Staff'}
        subtitle={
          editing
            ? 'Perbarui profil, profesi, keahlian, atau status aktif akun staff.'
            : 'Buat akun baru untuk Psikolog atau Terapis.'
        }
        onClose={closeModal}
      >
        {editing && editDetailQuery.isPending ? (
          <div className="py-4">
            <ListSkeleton count={2} />
          </div>
        ) : editing && editDetailQuery.isError ? (
          <div className="space-y-3">
            <ErrorBanner
              message={getApiErrorMessage(
                editDetailQuery.error,
                'Gagal memuat data lengkap staff.',
              )}
              onRetry={() => void editDetailQuery.refetch()}
            />
            <button
              type="button"
              onClick={closeModal}
              className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold"
            >
              Tutup
            </button>
          </div>
        ) : (
          <StaffForm
            key={editing ? `edit-${editDetailQuery.data?.id ?? editing.id}` : 'create'}
            initialDetail={editing ? (editDetailQuery.data ?? null) : null}
            isSaving={isSaving}
            externalError={editExternalError}
            onClearExternalError={() => setEditExternalError('')}
            onCancel={closeModal}
            onSubmitCreate={handleCreate}
            onSubmitUpdate={handleUpdate}
          />
        )}
      </AdminModal>

      {/* Modal Nonaktifkan / Aktifkan Akun */}
      <AdminModal
        open={Boolean(statusTarget)}
        title={
          statusTarget?.nextActive
            ? 'Aktifkan Kembali Akun Staff'
            : 'Nonaktifkan Akun Staff'
        }
        subtitle={
          statusTarget?.nextActive
            ? 'Akun akan kembali dapat login dan tampil di pilihan jadwal baru.'
            : 'Memerlukan verifikasi Sudo Mode karena mengubah status aktif akun.'
        }
        onClose={() => {
          if (updateMutation.isPending) return
          setStatusTarget(null)
          setStatusModalError('')
        }}
      >
        {statusTarget && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  statusTarget.nextActive
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600'
                    : 'bg-amber-50 dark:bg-amber-950/50 text-amber-600'
                }`}
              >
                {statusTarget.nextActive ? (
                  <UserCheck className="w-5 h-5" />
                ) : (
                  <UserX className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {statusTarget.nextActive
                    ? `Aktifkan kembali “${statusTarget.staff.nama}”?`
                    : `Nonaktifkan “${statusTarget.staff.nama}”?`}
                </p>
                {statusTarget.nextActive ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Staff ini akan kembali dapat masuk ke aplikasi, mengelola
                    ketersediaan, dan dipilih pada penjadwalan layanan baru.
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {statusTarget.fromDeleteAttempt
                      ? 'Akun ini sudah memiliki riwayat operasional sehingga tidak dapat dihapus permanen. Penonaktifan akan langsung mencabut sesi aktif & akses login, menyembunyikan staff dari jadwal baru, sambil menjaga seluruh riwayat pelayanan dan audit log tetap utuh.'
                      : 'Akses login dan seluruh sesi aktif pengguna ini akan langsung dicabut seketika. Staff disembunyikan dari jadwal baru, namun namanya tetap tampil normal di riwayat pelayanan dan audit log.'}
                  </p>
                )}
              </div>
            </div>

            {!statusTarget.nextActive &&
              statusTarget.staff.upcomingScheduleCount > 0 && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-3.5 py-2.5 text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Staff ini masih memiliki{' '}
                    <strong>
                      {statusTarget.staff.upcomingScheduleCount} jadwal pelayanan
                      aktif mendatang
                    </strong>
                    . Pindahkan atau batalkan jadwal tersebut terlebih dahulu
                    sebelum menonaktifkan akun.
                  </span>
                </div>
              )}

            {statusModalError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300 leading-relaxed"
              >
                {statusModalError}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={updateMutation.isPending}
                onClick={() => {
                  setStatusTarget(null)
                  setStatusModalError('')
                }}
                className="flex-1 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={updateMutation.isPending}
                onClick={() => void handleConfirmStatusChange()}
                className={`flex-1 h-10 rounded-lg text-white text-xs font-semibold shadow-sm transition disabled:opacity-60 ${
                  statusTarget.nextActive
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {updateMutation.isPending
                  ? 'Memproses...'
                  : statusTarget.nextActive
                    ? 'Aktifkan Akun'
                    : 'Nonaktifkan Akun'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>

      {/* Modal Anonimisasi Data Pribadi (Right to Erasure) */}
      <AdminModal
        open={Boolean(anonymizeTarget)}
        title="Anonimisasi Data Pribadi"
        subtitle="Aksi permanen (Right to Erasure) — dilindungi Sudo Mode Admin."
        onClose={() => {
          if (anonymizeMutation.isPending) return
          setAnonymizeTarget(null)
          setAnonymizeError('')
        }}
      >
        {anonymizeTarget && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-500 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Anonimisasi identitas “{anonymizeTarget.nama}”?
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Nama akan diubah menjadi{' '}
                  <span className="font-semibold">
                    “Pengguna Dihapus #{anonymizeTarget.id}”
                  </span>
                  , email &amp; username diganti nilai acak unik, dan NIK
                  dikosongkan (null). Record ID akun tidak dihapus sehingga
                  seluruh riwayat jadwal dan audit log tetap utuh.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-3.5 py-2.5 text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed">
              Tindakan ini bersifat <strong>permanen dan tidak dapat dibatalkan</strong>.
              Akun yang telah dianonimisasi tidak dapat diaktifkan kembali.
            </div>

            {anonymizeError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300 leading-relaxed"
              >
                {anonymizeError}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={anonymizeMutation.isPending}
                onClick={() => {
                  setAnonymizeTarget(null)
                  setAnonymizeError('')
                }}
                className="flex-1 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={anonymizeMutation.isPending}
                onClick={() => void handleConfirmAnonymize()}
                className="flex-1 h-10 rounded-lg bg-[#EA4335] hover:bg-red-600 text-white text-xs font-semibold shadow-sm transition disabled:opacity-60"
              >
                {anonymizeMutation.isPending
                  ? 'Memproses...'
                  : 'Anonimisasi Permanen'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>

      {/* Modal Konfirmasi Password Admin (Sudo Mode 15 Menit) */}
      <SudoPasswordModal
        key={
          pendingSudo
            ? `sudo-${pendingSudo.type}-${pendingSudo.id}-${pendingSudo.attempt}`
            : 'sudo-idle'
        }
        open={Boolean(pendingSudo)}
        staffName={pendingSudo?.staffName ?? ''}
        sensitiveFields={pendingSudo?.sensitiveFields ?? []}
        isSubmitting={
          isVerifyingSudo ||
          updateMutation.isPending ||
          anonymizeMutation.isPending
        }
        errorMessage={sudoError}
        onClose={() => {
          setPendingSudo(null)
          setSudoError('')
        }}
        onConfirm={handleConfirmSudo}
      />

      {/* Modal Konfirmasi Hapus Permanen Staff (Hanya untuk akun tanpa riwayat) */}
      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Hapus Permanen Akun Staff"
        itemName={deleteTarget?.nama ?? ''}
        description="Akun ini belum memiliki riwayat jadwal, ketersediaan, maupun log aktivitas, sehingga dapat dihapus secara permanen."
        errorMessage={deleteError}
        isDeleting={deleteMutation.isPending}
        fallbackActionLabel={
          deleteCanFallbackDeactivate ? 'Nonaktifkan Akun Saja' : undefined
        }
        onFallbackAction={
          deleteCanFallbackDeactivate
            ? handleFallbackFromDeleteToDeactivate
            : undefined
        }
        onClose={() => {
          setDeleteTarget(null)
          setDeleteError('')
          setDeleteCanFallbackDeactivate(false)
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </MobileShell>
  )
}
