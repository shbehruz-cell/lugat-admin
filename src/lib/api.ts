import {redirect} from "react-router"

export const API_PREFIX = "/api"
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, "")
// serverda sayt shu manzilning 8088-portida
export const SITE_URL: string = (import.meta.env.VITE_SITE_URL || (import.meta.env.DEV ? "http://localhost:5173" : location.protocol + "//" + location.hostname + ":8088")).replace(/\/$/, "")

export type Method = "GET" | "POST" | "PATCH" | "DELETE"

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

const TOKEN_KEY = "blackpearl-admin-token"

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY)
}

export function saveToken(token: string, isRemembered: boolean) {
  clearToken()
  ;(isRemembered ? localStorage : sessionStorage).setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(TOKEN_KEY)
}

interface IPayload {
  sub?: number
  username: string
  permissions?: string[]
  roles?: string[]
  exp?: number
}

function payload(token = getToken()): IPayload {
  try {
    const part = (token ?? "").split(".")[1].replace(/-/g, "+").replace(/_/g, "/")
    const bytes = Uint8Array.from(atob(part), (char) => char.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return {username: ""}
  }
}

export const getUsername = () => payload().username
export const getRoles = () => payload().roles ?? []
export const can = (permission: string) => (payload().permissions ?? []).includes(permission)

const CONTENT = ["languages", "parts-of-speech", "property-categories", "properties", "pronunciation-categories", "dictionaries", "words", "meanings", "examples", "pronunciations"]

export const canEditContent = () => CONTENT.some((resource) => can(resource + ":create") || can(resource + ":update"))
export const canManageAccess = () => can("roles:read") || can("users:read")
export const isStaff = () => canEditContent() || canManageAccess()

let renewing: Promise<void> | null = null

export async function renewToken() {
  const token = getToken()
  const left = token ? (payload(token).exp ?? 0) - Date.now() / 1000 : 0
  if (!token || left <= 0 || left > 600) {
    return
  }

  renewing ??= fetch(API_PREFIX + "/auth/refresh", {method: "POST", headers: {Authorization: "Bearer " + token}})
    .then((response) => response.ok ? response.json() : null)
    .then((result) => {
      const next = result?.data?.access_token
      if (next && getToken() === token) {
        saveToken(next, localStorage.getItem(TOKEN_KEY) !== null)
      }
    })
    .catch(() => undefined)
    .finally(() => {
      renewing = null
    })
  await renewing
}

/** Router ichidagi (BASE'siz) kirish sahifasi manzili */
export function loginPath(): string {
  const {pathname, search} = window.location
  const path = pathname.slice(BASE.length) || "/"
  return path === "/" || path === "/login" ? "/login" : "/login?next=" + encodeURIComponent(path + search)
}

export function nextPath(search: string): string {
  const next = new URLSearchParams(search).get("next") ?? "/"
  return /^\/(?![/\\])/.test(next) ? next : "/"
}

export async function request<T>(url: string, method: Method = "GET", body?: unknown): Promise<T> {
  await renewToken()
  const headers: Record<string, string> = {Authorization: "Bearer " + getToken()}
  if (body !== undefined && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json"
  }

  const response = await fetch(API_PREFIX + url, {
    method,
    headers,
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError("Serverga ulanib bo'lmadi. Internet aloqasini tekshiring.", 0)
  })

  if (response.status === 401) {
    clearToken()
    throw redirect(loginPath())
  }

  const result = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(toMessage(result?.message, response.status), response.status)
  }

  return result?.data
}

/** Ruxsat bo'lmasa bo'sh ro'yxat; boshqa xatolar yashirilmaydi */
export async function list<T>(url: string): Promise<T[]> {
  try {
    return (await request<T[]>(url)) ?? []
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) {
      return []
    }

    throw error
  }
}

function toMessage(message: unknown, status: number): string {
  if (Array.isArray(message)) {
    return "Ma'lumotlar noto'g'ri: " + message.join("; ")
  }

  if (typeof message === "string" && message) {
    return message
  }

  if (status === 403) {
    return "Bu amal uchun ruxsatingiz yo'q"
  }

  return status >= 500 ? "Serverda xatolik yuz berdi. Keyinroq urinib ko'ring." : "So'rov bajarilmadi (" + status + ")"
}

export function errorMessage(error: unknown): string {
  if (error instanceof Response) {
    window.location.assign(BASE + (error.headers.get("Location") ?? "/login"))
    return ""
  }

  return error instanceof Error ? error.message : "Noma'lum xatolik"
}
