import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  INITIAL_AVAILABILITIES,
  INITIAL_CLIENTS,
  INITIAL_PROFESSIONS,
  INITIAL_ROOMS,
  INITIAL_SCHEDULES,
  INITIAL_SERVICES,
  INITIAL_USER,
} from '../services/schedulingService'
import type {
  Availability,
  Client,
  Profession,
  RegisterPayload,
  Room,
  Schedule,
  ScheduleFormInput,
  ScheduleWithRelations,
  Service,
  User,
} from '../types/scheduling'
import { SchedulingContext } from './schedulingStore'

// mockup data, when backend is done, replace with ([])
export function SchedulingProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(INITIAL_USER)
  const [darkMode, setDarkMode] = useState(false)

  const [clients, setClients] = useState<Client[]>(INITIAL_CLIENTS)
  const [professions] = useState<Profession[]>(INITIAL_PROFESSIONS)
  const [availabilities] = useState<Availability[]>(INITIAL_AVAILABILITIES)
  const [rooms] = useState<Room[]>(INITIAL_ROOMS)
  const [services] = useState<Service[]>(INITIAL_SERVICES)
  const [rawSchedules, setRawSchedules] =
    useState<Schedule[]>(INITIAL_SCHEDULES)
  const [lastCancelledSchedule, setLastCancelledSchedule] =
    useState<ScheduleWithRelations | null>(null)

  // checks dark mode
  useEffect(() => {
    const root = document.documentElement
    if (darkMode) {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }, [darkMode])

  // checks session
  useEffect(() => {

  }, [])

  // checks schedules, rooms, and services from backend when user is logged in
  useEffect(() => {

  }, [currentUser])

  const schedules = useMemo<ScheduleWithRelations[]>(() => {
    return rawSchedules
      .map((sched) => {
        const client =
          clients.find((c) => c.id === sched.clientId) ?? clients[0]
        const profession =
          professions.find((p) => p.id === sched.professionId) ?? professions[0]
        const room = rooms.find((r) => r.id === sched.roomId) ?? rooms[0]
        const service =
          services.find((s) => s.id === sched.serviceId) ?? services[0]
        return {
          ...sched,
          client,
          profession,
          room,
          service,
        }
      })
      .sort((a, b) => {
        const keyA = `${a.tanggal}T${a.waktuMulai}`
        const keyB = `${b.tanggal}T${b.waktuMulai}`
        return keyA.localeCompare(keyB)
      })
  }, [rawSchedules, clients, professions, rooms, services])

  const upcomingSchedule = useMemo<ScheduleWithRelations | null>(() => {
    const pending = schedules.filter((s) => !s.status)
    return pending.length > 0 ? pending[0] : null
  }, [schedules])

  const lastCompletedSchedule = useMemo<ScheduleWithRelations | null>(() => {
    const completed = schedules.filter((s) => s.status)
    return completed.length > 0 ? completed[completed.length - 1] : null
  }, [schedules])

  // temporary, will update w/ API call buat nnti backend
  const login = (username: string, _password: string): boolean => {
    const trimmed = username.trim()
    if (!trimmed) return false
    setCurrentUser((prev) => ({
      id: prev?.id ?? 1,
      username: trimmed,
      nama:
        trimmed.toLowerCase() === 'adisusanto' ||
        trimmed.toLowerCase().includes('adi')
          ? 'Adi Susanto'
          : prev?.nama ?? trimmed,
      role: prev?.role ?? 'ADMIN',
      nik: prev?.nik ?? '3174051209950001',
      email: prev?.email ?? `${trimmed}@bppconsultant.id`,
    }))
    return true
  }

  // same as login
  const register = (payload: RegisterPayload) => {
    setCurrentUser({
      id: Date.now(),
      username: payload.username.trim() || 'adminbpp',
      nama: payload.nama.trim() || 'Admin BPP',
      role: payload.role,
      nik: payload.nik.trim(),
      email: payload.email.trim(),
    })
  }

// same as login
  const logout = () => {
    setCurrentUser(null)
  }

  // temporary placeholder, nnti delete kl udh ad backend
  const ensureClientByName = (name: string): Client => {
    const cleanName = name.trim()
    const existing = clients.find(
      (c) => c.nama.toLowerCase() === cleanName.toLowerCase(),
    )
    if (existing) return existing
    const nextId =
      clients.reduce((max, c) => (c.id > max ? c.id : max), 104) + 1
    const created: Client = {
      id: nextId,
      kodeKlien: `#${nextId}`,
      nama: cleanName || `Klien ${nextId}`,
    }
    setClients((prev) => [...prev, created])
    return created
  }
//

  const createSchedule = (input: ScheduleFormInput): Schedule => {
    const client = ensureClientByName(input.clientName)
    const nextId =
      rawSchedules.reduce((max, s) => (s.id > max ? s.id : max), 104) + 1
    const newSched: Schedule = {
      id: nextId,
      clientId: client.id,
      professionId: input.professionId,
      roomId: input.roomId,
      serviceId: input.serviceId,
      tanggal: input.tanggal,
      waktuMulai: input.waktuMulai,
      waktuSelesai: input.waktuSelesai,
      status: input.status,
    }
    setRawSchedules((prev) => [...prev, newSched])
    return newSched
  }

  const updateSchedule = (id: number, input: ScheduleFormInput) => {
    const client = ensureClientByName(input.clientName)
    setRawSchedules((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              clientId: client.id,
              professionId: input.professionId,
              roomId: input.roomId,
              serviceId: input.serviceId,
              tanggal: input.tanggal,
              waktuMulai: input.waktuMulai,
              waktuSelesai: input.waktuSelesai,
              status: input.status,
            }
          : s,
      ),
    )
  }

  const cancelSchedule = (id: number): ScheduleWithRelations | null => {
    const found = schedules.find((s) => s.id === id) ?? null
    if (found) {
      setLastCancelledSchedule(found)
      setRawSchedules((prev) => prev.filter((s) => s.id !== id))
    }
    return found
  }

  const toggleScheduleCompleted = (id: number) => {
    setRawSchedules((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: !s.status } : s)),
    )
  }

  const getScheduleById = (id: number) => schedules.find((s) => s.id === id)

  return (
    <SchedulingContext.Provider
      value={{
        currentUser,
        darkMode,
        clients,
        professions,
        availabilities,
        rooms,
        services,
        schedules,
        upcomingSchedule,
        lastCompletedSchedule,
        lastCancelledSchedule,
        login,
        register,
        logout,
        setDarkMode,
        createSchedule,
        updateSchedule,
        cancelSchedule,
        toggleScheduleCompleted,
        getScheduleById,
      }}
    >
      {children}
    </SchedulingContext.Provider>
  )
}
