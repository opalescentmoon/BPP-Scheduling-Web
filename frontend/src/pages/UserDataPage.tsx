import bppLogo from '../assets/BPP Consultant Logo.png'
import {
  ChangeEmailForm,
  ChangePasswordForm,
  ProfileForm,
} from '../components/IdentityForms'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import {
  BIDANG_KEAHLIAN_LABELS,
  getRoleSubtitle,
  JENIS_PROFESI_LABELS,
} from '../constants/professionLabels'
import { getDefaultRouteForRole } from '../context/authStore'
import { useScheduling } from '../context/schedulingStore'

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="text-slate-400">{label}</span>
      <span className="font-medium text-slate-700 dark:text-slate-200 text-right">
        {value}
      </span>
    </div>
  )
}

export function UserDataPage() {
  const { currentUser } = useScheduling()

  const homePath = currentUser
    ? getDefaultRouteForRole(currentUser.role)
    : '/dashboard'
  const jenisProfesi = currentUser?.profession?.jenisProfesi
  const bidangKeahlian = currentUser?.profession?.bidangKeahlian

  return (
    <MobileShell bgWhite>
      <MobileHeader title="Data Pribadi Pengguna" backTo={homePath} />

      <main className="flex-1 px-6 py-7 flex flex-col items-center overflow-y-auto">
        {/* Digital BPP Card */}
        <div className="w-full rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 shadow-[0_6px_24px_rgba(15,23,42,0.06)] p-6 flex flex-col items-center">
          <img
            src={bppLogo}
            alt="BPP Consultant"
            className="w-52 h-auto object-contain"
          />

          {currentUser && (
            <div className="w-full mt-5 pt-4 border-t border-slate-100 dark:border-slate-700 space-y-3">
              <div className="text-center space-y-0.5">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {currentUser.nama}
                </p>
                <p className="text-xs text-[#1D74F5] dark:text-blue-400 font-medium">
                  {getRoleSubtitle(currentUser)} • @{currentUser.username}
                </p>
              </div>
              <div className="space-y-1.5">
                <ReadOnlyField label="NIK" value={currentUser.nik ?? '-'} />
                {jenisProfesi && (
                  <ReadOnlyField
                    label="Jenis Profesi"
                    value={JENIS_PROFESI_LABELS[jenisProfesi]}
                  />
                )}
                {bidangKeahlian && (
                  <ReadOnlyField
                    label="Bidang Keahlian"
                    value={BIDANG_KEAHLIAN_LABELS[bidangKeahlian]}
                  />
                )}
                <ReadOnlyField label="Email" value={currentUser.email} />
              </div>
            </div>
          )}
        </div>

        {currentUser && (
          <div className="w-full mt-6 space-y-6 pb-4">
            <ProfileForm
              key={`${currentUser.nama}|${currentUser.username}`}
              user={currentUser}
            />
            <div className="border-t border-slate-100 dark:border-slate-800 pt-5">
              <ChangeEmailForm user={currentUser} />
            </div>
            <div className="border-t border-slate-100 dark:border-slate-800 pt-5">
              <ChangePasswordForm />
            </div>
          </div>
        )}
      </main>
    </MobileShell>
  )
}
