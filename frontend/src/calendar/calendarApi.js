import { apiFetch } from '../apiClient'

const BASE = '/api/calendar'

function calendarPath(id, suffix = '') {
  return `${BASE}/calendars/${encodeURIComponent(id)}/${suffix}`
}

export const api = {
  calendars: () => apiFetch(`${BASE}/calendars/`),
  createCalendar: (data) => apiFetch(`${BASE}/calendars/`, { method: 'POST', body: data }),
  updateCalendar: (id, data) =>
    apiFetch(calendarPath(id), { method: 'PATCH', body: data }),
  trashCalendar: (id) =>
    apiFetch(calendarPath(id, 'trash/'), { method: 'POST', body: {} }),
  restoreCalendar: (id) =>
    apiFetch(calendarPath(id, 'restore/'), { method: 'POST', body: {} }),
  deleteCalendar: (id) => apiFetch(calendarPath(id), { method: 'DELETE' }),

  members: (calendarId) => apiFetch(calendarPath(calendarId, 'members/')),
  invite: (calendarId, data) =>
    apiFetch(calendarPath(calendarId, 'members/'), { method: 'POST', body: data }),
  updateMember: (calendarId, memberId, data) =>
    apiFetch(calendarPath(calendarId, `members/${encodeURIComponent(memberId)}/`), {
      method: 'PATCH',
      body: data,
    }),
  removeMember: (calendarId, memberId) =>
    apiFetch(calendarPath(calendarId, `members/${encodeURIComponent(memberId)}/`), {
      method: 'DELETE',
    }),

  events: (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value) query.set(key, value)
    })
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return apiFetch(`${BASE}/events/${suffix}`)
  },
  createEvent: (data) => apiFetch(`${BASE}/events/`, { method: 'POST', body: data }),
  enhanceNotes: (notes) =>
    apiFetch(`${BASE}/events/enhance-notes/`, { method: 'POST', body: { notes } }),
  updateEvent: (id, data) =>
    apiFetch(`${BASE}/events/${encodeURIComponent(id)}/`, { method: 'PATCH', body: data }),
  deleteEvent: (id) =>
    apiFetch(`${BASE}/events/${encodeURIComponent(id)}/`, { method: 'DELETE' }),

  pendingInvites: () => apiFetch(`${BASE}/invitations/`),
  inviteDetail: (token) =>
    apiFetch(`${BASE}/invitations/${encodeURIComponent(token)}/`, { auth: false }),
  acceptInvite: (token) =>
    apiFetch(`${BASE}/invitations/${encodeURIComponent(token)}/accept/`, { method: 'POST' }),
  declineInvite: (token) =>
    apiFetch(`${BASE}/invitations/${encodeURIComponent(token)}/decline/`, { method: 'POST' }),
}
