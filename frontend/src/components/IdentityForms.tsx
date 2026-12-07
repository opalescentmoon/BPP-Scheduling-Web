import { useState } from 'react'
import type { SubmitEvent } from 'react'
import {
  useUpdateEmailMutation,
  useUpdatePasswordMutation,
  useUpdateProfileMutation,
} from '../hooks/useAuthData'
import { getApiErrorMessage } from '../services/apiClient'
import type { User } from '../types/scheduling'

const INPUT_CLASS =
  'w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 disabled:opacity-60 transition'
const BUTTON_CLASS =
  'w-full h-9 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] disabled:opacity-60 disabled:cursor-not-allowed text-xs font-semibold text-white transition'

function FormMessages({ error, success }: { error: string; success: string }) {
  return (
    <>
      {error && (
        <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs text-red-600 dark:text-red-300">
          {error}
        </div>
      )}
      {success && (
        <p className="text-xs text-emerald-600 dark:text-emerald-400">
          {success}
        </p>
      )}
    </>
  )
}

export function ProfileForm({ user }: { user: User }) {
  const mutation = useUpdateProfileMutation()
  const [nama, setNama] = useState(user.nama)
  const [username, setUsername] = useState(user.username)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSuccess('')
    if (!nama.trim() || username.trim().length < 3) {
      setError('Nama wajib diisi dan Username minimal 3 karakter.')
      return
    }
    setError('')
    try {
      const updated = await mutation.mutateAsync({ nama, username })
      setNama(updated.nama)
      setUsername(updated.username)
      setSuccess('Profil berhasil diperbarui.')
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal memperbarui profil.'))
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
        Ubah Profil
      </h3>
      <input
        type="text"
        value={nama}
        onChange={(e) => setNama(e.target.value)}
        placeholder="Nama Lengkap"
        disabled={mutation.isPending}
        className={INPUT_CLASS}
      />
      <input
        type="text"
        autoComplete="username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="Username"
        disabled={mutation.isPending}
        className={INPUT_CLASS}
      />
      <FormMessages error={error} success={success} />
      <button type="submit" disabled={mutation.isPending} className={BUTTON_CLASS}>
        {mutation.isPending ? 'Menyimpan...' : 'Simpan Profil'}
      </button>
    </form>
  )
}

export function ChangeEmailForm({ user }: { user: User }) {
  const mutation = useUpdateEmailMutation()
  const [email, setEmail] = useState('')
  const [confirmEmail, setConfirmEmail] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSuccess('')
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || cleanEmail !== confirmEmail.trim().toLowerCase()) {
      setError('Email baru dan konfirmasi email tidak sama.')
      return
    }
    if (cleanEmail === user.email.toLowerCase()) {
      setError('Email baru sama dengan email saat ini.')
      return
    }
    if (!currentPassword) {
      setError('Masukkan password saat ini untuk mengubah email.')
      return
    }
    setError('')
    try {
      await mutation.mutateAsync({ email: cleanEmail, currentPassword })
      setEmail('')
      setConfirmEmail('')
      setCurrentPassword('')
      setSuccess('Email berhasil diperbarui.')
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal memperbarui email.'))
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
        Ubah Email
      </h3>
      <p className="text-[11px] text-slate-400">Email saat ini: {user.email}</p>
      <input
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email Baru"
        disabled={mutation.isPending}
        className={INPUT_CLASS}
      />
      <input
        type="email"
        value={confirmEmail}
        onChange={(e) => setConfirmEmail(e.target.value)}
        placeholder="Konfirmasi Email Baru"
        disabled={mutation.isPending}
        className={INPUT_CLASS}
      />
      <input
        type="password"
        autoComplete="current-password"
        value={currentPassword}
        onChange={(e) => setCurrentPassword(e.target.value)}
        placeholder="Password Saat Ini"
        disabled={mutation.isPending}
        className={INPUT_CLASS}
      />
      <FormMessages error={error} success={success} />
      <button type="submit" disabled={mutation.isPending} className={BUTTON_CLASS}>
        {mutation.isPending ? 'Menyimpan...' : 'Simpan Email'}
      </button>
    </form>
  )
}

export function ChangePasswordForm({ onDone }: { onDone?: () => void }) {
  const mutation = useUpdatePasswordMutation()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSuccess('')
    if (!currentPassword) {
      setError('Masukkan password saat ini.')
      return
    }
    if (newPassword.length < 8) {
      setError('Password baru minimal 8 karakter.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Password baru dan konfirmasi password tidak sama.')
      return
    }
    setError('')
    try {
      await mutation.mutateAsync({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setSuccess('Password berhasil diperbarui.')
      onDone?.()
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal memperbarui password.'))
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
        Ubah Password
      </h3>
      <input
        type="password"
        autoComplete="current-password"
        value={currentPassword}
        onChange={(e) => setCurrentPassword(e.target.value)}
        placeholder="Password Saat Ini"
        disabled={mutation.isPending}
        className={INPUT_CLASS}
      />
      <input
        type="password"
        autoComplete="new-password"
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
        placeholder="Password Baru (min. 8 karakter)"
        disabled={mutation.isPending}
        className={INPUT_CLASS}
      />
      <input
        type="password"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        placeholder="Konfirmasi Password Baru"
        disabled={mutation.isPending}
        className={INPUT_CLASS}
      />
      <FormMessages error={error} success={success} />
      <button type="submit" disabled={mutation.isPending} className={BUTTON_CLASS}>
        {mutation.isPending ? 'Menyimpan...' : 'Simpan Password'}
      </button>
    </form>
  )
}
