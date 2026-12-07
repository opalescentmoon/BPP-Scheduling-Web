import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import { getDefaultRouteForRole, useAuth } from '../context/authStore'

const GUIDE_ITEMS = [
  {
    id: 1,
    title: 'Lorem Ipsum',
    content:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Panduan pembuatan dan pengelolaan jadwal layanan psikologi BPP Consultant.',
  },
  {
    id: 2,
    title: 'Lorem Ipsum',
    content:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
  },
  {
    id: 3,
    title: 'Lorem Ipsum',
    content:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.',
  },
  {
    id: 4,
    title: 'Lorem Ipsum',
    content:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum.',
  },
  {
    id: 5,
    title: 'Lorem Ipsum',
    content:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia.',
  },
]

export function GuidePage() {
  const { user } = useAuth()
  const [openId, setOpenId] = useState<number | null>(null)
  const homePath = user ? getDefaultRouteForRole(user.role) : '/dashboard'

  return (
    <MobileShell>
      <MobileHeader
        title="Buku Panduan"
        backTo={homePath}
        centered={false}
      />

      <main className="flex-1 px-5 py-5 space-y-3 overflow-y-auto">
        {GUIDE_ITEMS.map((item) => {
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
