import { apiFetch, clearAuthToken, getAuthToken, setAuthToken } from './apiClient'

const USER_KEY = 'briefready_user'
const LEGACY_ACCOUNT_KEY = 'briefready_account'

function readUser() {
  try {
    const value = window.localStorage.getItem(USER_KEY)
    return value ? JSON.parse(value) : null
  } catch {
    return null
  }
}

function writeUser(user) {
  try {
    if (user) window.localStorage.setItem(USER_KEY, JSON.stringify(user))
    else window.localStorage.removeItem(USER_KEY)
  } catch {
    // The cached profile is a convenience; the bearer token remains the source of truth.
  }
}

function removeLegacyAccount() {
  try {
    window.localStorage.removeItem(LEGACY_ACCOUNT_KEY)
  } catch {
    // Ignore unavailable storage.
  }
}

function persistSession({ token, user }) {
  setAuthToken(token)
  writeUser(user)
  removeLegacyAccount()
  return user
}

export function loadUser() {
  if (!getAuthToken()) {
    writeUser(null)
    removeLegacyAccount()
    return null
  }
  const user = readUser()
  return user?.email ? user : null
}

export function saveUser(user) {
  writeUser(user)
}

export function clearUser() {
  clearAuthToken()
  writeUser(null)
  removeLegacyAccount()
}

export async function registerAccount({
  name,
  email,
  password,
  confirmPassword,
  captchaToken,
}) {
  return apiFetch('/api/auth/register/', {
    method: 'POST',
    auth: false,
    body: {
      name,
      email,
      password,
      confirm_password: confirmPassword,
      captcha_token: captchaToken,
    },
  })
}

export async function loginAccount({ email, password, captchaToken }) {
  return apiFetch('/api/auth/login/', {
    method: 'POST',
    auth: false,
    body: { email, password, captcha_token: captchaToken },
  })
}

export async function verifyEmailOtp({ email, purpose, code }) {
  const payload = await apiFetch('/api/auth/verify-otp/', {
    method: 'POST',
    auth: false,
    body: { email, purpose, code },
  })
  return persistSession(payload)
}

export async function resendEmailOtp({ email, purpose }) {
  return apiFetch('/api/auth/resend-otp/', {
    method: 'POST',
    auth: false,
    body: { email, purpose },
  })
}

export async function refreshCurrentUser() {
  if (!getAuthToken()) {
    writeUser(null)
    return null
  }
  try {
    const payload = await apiFetch('/api/auth/me/')
    writeUser(payload.user)
    return payload.user
  } catch (error) {
    if (error?.status === 401) {
      clearUser()
      return null
    }
    throw error
  }
}

export async function changePasswordAccount({
  currentPassword,
  newPassword,
  confirmPassword,
}) {
  return apiFetch('/api/auth/change-password/', {
    method: 'POST',
    body: {
      current_password: currentPassword,
      new_password: newPassword,
      confirm_password: confirmPassword,
    },
  })
}

export async function requestPasswordReset({ email }) {
  return apiFetch('/api/auth/forgot-password/', {
    method: 'POST',
    auth: false,
    body: { email },
  })
}

export async function resetPasswordWithOtp({
  email,
  code,
  newPassword,
  confirmPassword,
}) {
  return apiFetch('/api/auth/reset-password/', {
    method: 'POST',
    body: {
      email,
      code,
      new_password: newPassword,
      confirm_password: confirmPassword,
    },
  })
}

export async function signOutAccount() {
  try {
    if (getAuthToken()) await apiFetch('/api/auth/logout/', { method: 'POST' })
  } catch {
    // Local sign-out should succeed even if the server is unreachable.
  } finally {
    clearUser()
  }
}
