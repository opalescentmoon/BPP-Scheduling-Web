import axios from 'axios'
import type {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  User,
} from '../types/scheduling'
import {
  apiClient,
  clearStoredAccessToken,
  setStoredAccessToken,
} from './apiClient'
import { clearStoredSudoSession } from './sudoService'

export const AUTH_ENDPOINTS = {
  signIn: '/auth/sign-in',
  signUp: '/auth/sign-up',
  signOut: '/auth/sign-out',
  me: '/auth/me',
} as const

export async function signIn(payload: LoginPayload): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>(AUTH_ENDPOINTS.signIn, {
    username: payload.username.trim(),
    password: payload.password,
  })
  if (data.accessToken) {
    setStoredAccessToken(data.accessToken)
  }
  return data
}

export async function signUp(payload: RegisterPayload): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>(AUTH_ENDPOINTS.signUp, {
    username: payload.username.trim(),
    nik: payload.nik.trim(),
    email: payload.email.trim().toLowerCase(),
    nama: payload.nama.trim(),
    password: payload.password,
    jenisProfesi: payload.jenisProfesi,
    bidangKeahlian: payload.bidangKeahlian,
  })
  if (data.accessToken) {
    setStoredAccessToken(data.accessToken)
  }
  return data
}

export async function signOut(): Promise<void> {
  try {
    await apiClient.post(AUTH_ENDPOINTS.signOut)
  } catch (error: unknown) {
    // If the session is already invalid/expired on the server, still clear local state.
    if (!axios.isAxiosError(error) || error.response?.status !== 401) {
      throw error
    }
  } finally {
    clearStoredAccessToken()
    clearStoredSudoSession()
  }
}

export async function fetchCurrentUser(): Promise<User | null> {
  try {
    const { data } = await apiClient.get<User>(AUTH_ENDPOINTS.me)
    return data
  } catch (error: unknown) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      clearStoredAccessToken()
      return null
    }
    throw error
  }
}

