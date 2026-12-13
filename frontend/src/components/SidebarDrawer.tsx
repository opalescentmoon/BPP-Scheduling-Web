import {
  ClipboardList,
  Database,
  HeartHandshake,
  Home,
  IdCard,
  LogOut,
  Settings,
  UserCog,
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getRoleSubtitle } from '../constants/professionLabels'
import { getDefaultRouteForRole } from '../context/authStore'
import { useScheduling } from '../context/schedulingStore'
import { Role } from '../types/scheduling'

interface SidebarDrawerProps {
  open: boolean
  onClose: () => void
}

function getMenuItemsForRole(role: Role | undefined) {
  if (role === Role.STAFF) {
    return [
      { label: 'Beranda', path: '/staff', icon: Home },
      { label: 'Riwayat Layanan', path: '/staff/history', icon: ClipboardList },
      { label: 'Data Pengguna', path: '/staff/user-data', icon: IdCard },
      { label: 'Pengaturan', path: '/staff/settings', icon: Settings },
    ]
  }
  if (role === Role.OWNER) {
    return [
      { label: 'Beranda', path: '/owner', icon: Home },
      {
        label: 'Ketersediaan Staff',
        path: '/owner/availability',
        icon: HeartHandshake,
      },
      { label: 'Riwayat Layanan', path: '/owner/history', icon: ClipboardList },
      { label: 'Data Pengguna', path: '/owner/user-data', icon: IdCard },
      { label: 'Pengaturan', path: '/owner/settings', icon: Settings },
    ]
  }
  return [
    {
      label: 'Beranda',
      path: role ? getDefaultRouteForRole(role) : '/dashboard',
      icon: Home,
    },
    ...(role === Role.ADMIN
      ? [
          {
            label: 'Master Data',
            path: '/admin/master-data',
            icon: Database,
          },
          {
            label: 'Manajemen Staff',
            path: '/admin/staff',
            icon: UserCog,
          },
        ]
      : []),
    {
      label: 'Ketersediaan Staff',
      path: '/availability',
      icon: HeartHandshake,
    },
    { label: 'Riwayat Layanan', path: '/history', icon: ClipboardList },
    { label: 'Data Pengguna', path: '/user-data', icon: IdCard },
    { label: 'Pengaturan', path: '/settings', icon: Settings },
  ]
}

export function SidebarDrawer({ open, onClose }: SidebarDrawerProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const { currentUser, logout } = useScheduling()

  const displayName = currentUser?.nama ?? 'Pengguna'
  const roleLabel = getRoleSubtitle(currentUser)
  const initial = displayName.trim().charAt(0).toUpperCase() || 'U'

  const menuItems = getMenuItemsForRole(currentUser?.role)

  const handleNav = (path: string) => {
    onClose()
    navigate(path)
  }

  const handleLogout = async () => {
    onClose()
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className={`absolute inset-0 z-50 flex transition-opacity duration-300 ${
      open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
    }`}>
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Tutup menu navigasi"
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-[1px]"
      />

      {/* Drawer Panel */}
      <aside className={`relative z-10 w-[78%] max-w-75 h-full bg-white dark:bg-slate-900 rounded-r-3xl shadow-2xl flex flex-col justify-between overflow-hidden transition-transform duration-300 ease-out ${
        open ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div>
          {/* Blue User Profile Header */}
          <div className="bg-[#1D74F5] px-6 pt-10 pb-7 text-white rounded-tr-3xl">
            <div className="w-14 h-14 rounded-full bg-white text-[#1D74F5] font-extrabold text-2xl flex items-center justify-center shadow-sm">
              {initial}
            </div>
            <p className="mt-4 font-bold text-[17px] leading-snug">
              {displayName}
            </p>
            <p className="text-xs text-blue-100 mt-0.5 font-medium">
              {roleLabel}
            </p>
          </div>

          {/* Menu Items */}
          <nav className="py-4 px-3 space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon
              const active = location.pathname === item.path
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-medium transition ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/50 text-[#1D74F5] font-semibold'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon
                    className={`w-4.5 h-4.5 ${
                      active
                        ? 'text-[#1D74F5]'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

        {/* Bottom Logout */}
        <div className="border-t border-slate-100 dark:border-slate-800 p-4">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
          >
            <LogOut className="w-4.5 h-4.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>
    </div>
  )
}

