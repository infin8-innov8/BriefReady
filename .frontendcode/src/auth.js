const USER_KEY = 'briefready_user'
const ACCOUNT_KEY = 'briefready_account'

function readValue(key) {
  try {
    const value = window.localStorage.getItem(key)
    return value ? JSON.parse(value) : null
  } catch {
    return null
  }
}

function writeValue(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    return false
  }
  return true
}

function removeValue(key) {
  try {
    window.localStorage.removeItem(key)
  } catch {
    return
  }
}

export function loadUser() {
  const user = readValue(USER_KEY)
  return user?.email ? user : null
}

export function saveUser(user) {
  writeValue(USER_KEY, user)
}

export function clearUser() {
  removeValue(USER_KEY)
}

export function loadAccount() {
  const account = readValue(ACCOUNT_KEY)
  return account?.email ? account : null
}

export function registerAccount(account) {
  writeValue(ACCOUNT_KEY, account)
  saveUser(account)
  return account
}

export function findAccount(email) {
  const account = loadAccount()
  return account && account.email === email ? account : null
}
