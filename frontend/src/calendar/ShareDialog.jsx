import { useEffect, useState } from 'react'
import {
  Check,
  Copy,
  EnvelopeSimple,
  PaperPlaneTilt,
  Trash,
  UserPlus,
  UsersThree,
  X,
} from '@phosphor-icons/react'
import { api } from './calendarApi'
import { COLOR_OPTIONS, colorMeta } from './datetime'
import { useCalendarDialog } from './useCalendarDialog'

export default function ShareDialog({
  calendar,
  onClose,
  onCalendarUpdated,
  onTrashed,
}) {
  const isOwner = calendar.role === 'owner'
  const meta = colorMeta(calendar.color)
  useCalendarDialog(onClose)

  const [members, setMembers] = useState([])
  const [membersLoading, setMembersLoading] = useState(true)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')

  const [name, setName] = useState(calendar.name)
  const [description, setDescription] = useState(calendar.description || '')
  const [color, setColor] = useState(calendar.color)
  const [saving, setSaving] = useState(false)

  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('viewer')
  const [inviting, setInviting] = useState(false)
  const [inviteNotice, setInviteNotice] = useState('')

  const [movingToTrash, setMovingToTrash] = useState(false)

  useEffect(() => {
    let active = true
    async function loadMembers() {
      setMembersLoading(true)
      try {
        const payload = await api.members(calendar.id)
        if (active) {
          setMembers(payload.members || [])
          setError('')
        }
      } catch (requestError) {
        if (active) setError(requestError?.message || 'Could not load members.')
      } finally {
        if (active) setMembersLoading(false)
      }
    }
    loadMembers()
    return () => {
      active = false
    }
  }, [calendar.id])

  async function copyLink(link, key) {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(key)
      window.setTimeout(() => setCopied((current) => (current === key ? '' : current)), 1800)
    } catch {
      setError('Could not copy automatically. Select the link and copy it manually.')
    }
  }

  async function handleSaveSettings(event) {
    event.preventDefault()
    if (!isOwner || saving) return
    setSaving(true)
    setError('')
    try {
      await api.updateCalendar(calendar.id, {
        name: name.trim(),
        description: description.trim(),
        color,
      })
      await onCalendarUpdated()
    } catch (requestError) {
      setError(requestError?.message || 'Could not update this calendar.')
    } finally {
      setSaving(false)
    }
  }

  async function handleInvite(event) {
    event.preventDefault()
    if (!isOwner || inviting) return
    setInviting(true)
    setError('')
    try {
      const payload = await api.invite(calendar.id, {
        email: inviteEmail.trim(),
        role: inviteRole,
      })
      setMembers((current) => [...current, payload.member])
      setInviteEmail('')
      setInviteNotice(
        payload.emailSent === false
          ? `Invitation created for ${payload.member.email}, but the email could not be sent. Share the link below instead.`
          : `Invitation email sent to ${payload.member.email}.`,
      )
      await onCalendarUpdated()
    } catch (requestError) {
      setError(requestError?.message || 'Could not send this invitation.')
    } finally {
      setInviting(false)
    }
  }

  async function handleRoleChange(member, role) {
    if (!isOwner) return
    setError('')
    try {
      const payload = await api.updateMember(calendar.id, member.id, { role })
      setMembers((current) =>
        current.map((item) => (item.id === member.id ? payload.member : item)),
      )
    } catch (requestError) {
      setError(requestError?.message || 'Could not change this role.')
    }
  }

  async function handleRemove(member) {
    if (!isOwner) return
    setError('')
    try {
      await api.removeMember(calendar.id, member.id)
      setMembers((current) => current.filter((item) => item.id !== member.id))
      await onCalendarUpdated()
    } catch (requestError) {
      setError(requestError?.message || 'Could not remove this member.')
    }
  }

  async function handleTrash() {
    if (!isOwner || movingToTrash) return
    setMovingToTrash(true)
    setError('')
    try {
      const payload = await api.trashCalendar(calendar.id)
      await onTrashed(payload.calendar || calendar)
    } catch (requestError) {
      setError(requestError?.message || 'Could not move this calendar to trash.')
      setMovingToTrash(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-ink/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-dialog-title"
        className="my-auto flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_30px_80px_-24px_rgba(16,38,61,0.55)]"
      >
        <div className="flex shrink-0 items-start justify-between border-b border-line px-6 py-5">
          <div className="flex items-start gap-3">
            <span
              className="mt-1 grid h-10 w-10 place-items-center rounded-2xl"
              style={{ background: meta.soft, color: meta.hex }}
            >
              <UsersThree size={20} weight="bold" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-teal">
                {isOwner ? 'Manage calendar' : 'Calendar access'}
              </p>
              <h2
                id="share-dialog-title"
                className="mt-0.5 font-display text-2xl font-semibold tracking-tight text-strong"
              >
                {calendar.name}
              </h2>
              <p className="mt-1 text-xs text-muted">
                {isOwner
                  ? 'Update details, invite teammates, and manage roles.'
                  : 'Only the calendar owner can change sharing settings.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sharing dialog"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted transition hover:border-strong/20 hover:text-strong"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-missing/20 bg-missing-bg px-3.5 py-3 text-xs font-semibold leading-5 text-missing"
            >
              {error}
            </p>
          )}

          {isOwner && (
            <form onSubmit={handleSaveSettings} className="rounded-2xl border border-line bg-paper/60 p-4">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                Calendar details
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-bold text-strong">Name</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="field mt-1.5"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-strong">Description</span>
                  <input
                    type="text"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Optional context"
                    className="field mt-1.5"
                  />
                </label>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {COLOR_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setColor(option.value)}
                      aria-label={option.label}
                      aria-pressed={color === option.value}
                      className={`grid h-7 w-7 place-items-center rounded-full border-2 transition ${
                        color === option.value ? 'border-strong scale-110' : 'border-transparent'
                      }`}
                      style={{ background: option.hex }}
                    >
                      {color === option.value && <span className="h-2 w-2 rounded-full bg-white" />}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-white transition hover:bg-primary-hover disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Save details'}
                </button>
              </div>
            </form>
          )}

          <div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                  People with access
                </p>
                <p className="mt-1 text-xs text-muted">
                  {calendar.memberCount} {calendar.memberCount === 1 ? 'person' : 'people'} invited or active
                </p>
              </div>
            </div>

            <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line">
              {membersLoading ? (
                <p className="px-4 py-5 text-xs font-medium text-muted">Loading members…</p>
              ) : members.length === 0 ? (
                <p className="px-4 py-5 text-xs font-medium text-muted">No members yet.</p>
              ) : (
                members.map((member) => {
                  const isOwnerRow = member.role === 'owner'
                  const rowKey = `${member.id}-${member.status}`
                  return (
                    <div key={rowKey} className="bg-surface px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold text-strong">
                              {member.userName || member.email}
                            </p>
                            {isOwnerRow && (
                              <span className="rounded-full bg-teal-tint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-teal">
                                Owner
                              </span>
                            )}
                            {member.status === 'pending' && (
                              <span className="rounded-full bg-amber-tint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-unclear">
                                Pending
                              </span>
                            )}
                          </div>
                          {member.userName && (
                            <p className="mt-0.5 truncate text-xs text-muted">{member.email}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {isOwner ? (
                            isOwnerRow ? null : (
                              <>
                                <select
                                  value={member.role}
                                  onChange={(event) => handleRoleChange(member, event.target.value)}
                                  aria-label={`Role for ${member.email}`}
                                  className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-strong"
                                >
                                  <option value="editor">Editor</option>
                                  <option value="viewer">Viewer</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() => handleRemove(member)}
                                  aria-label={`Remove ${member.email}`}
                                  className="grid h-8 w-8 place-items-center rounded-full border border-line text-muted transition hover:border-missing/30 hover:text-missing"
                                >
                                  <Trash size={14} weight="bold" />
                                </button>
                              </>
                            )
                          ) : (
                            <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold capitalize text-muted">
                              {member.role}
                            </span>
                          )}
                        </div>
                      </div>

                      {isOwner && member.status === 'pending' && member.inviteUrl && (
                        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-line bg-paper px-3 py-2">
                          <p className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted">
                            {member.inviteUrl}
                          </p>
                          <button
                            type="button"
                            onClick={() => copyLink(member.inviteUrl, rowKey)}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-strong transition hover:border-teal/40 hover:text-teal"
                          >
                            {copied === rowKey ? (
                              <>
                                <Check size={12} weight="bold" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy size={12} weight="bold" /> Copy link
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {isOwner && (
            <form onSubmit={handleInvite} className="rounded-2xl border border-line bg-paper/60 p-4">
              <div className="flex items-center gap-2">
                <UserPlus size={17} weight="bold" className="text-teal" />
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
                  Invite someone
                </p>
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <EnvelopeSimple
                    size={15}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(event) => setInviteEmail(event.target.value)}
                    placeholder="teammate@studio.com"
                    className="field pl-9"
                  />
                </div>
                <select
                  value={inviteRole}
                  onChange={(event) => setInviteRole(event.target.value)}
                  aria-label="Invite role"
                  className="field sm:w-32"
                >
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                </select>
                <button
                  type="submit"
                  disabled={inviting}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white transition hover:bg-primary-hover disabled:opacity-60"
                >
                  <PaperPlaneTilt size={15} weight="bold" />
                  {inviting ? 'Inviting…' : 'Invite'}
                </button>
              </div>
              {inviteNotice && (
                <p
                  role="status"
                  className="mt-2.5 rounded-xl border border-line bg-surface px-3 py-2 text-[11px] font-semibold leading-5 text-muted"
                >
                  {inviteNotice}
                </p>
              )}
              <p className="mt-2.5 text-[11px] leading-5 text-muted">
                We email them a branded invitation link. They will need to sign in with this exact
                email to accept.
              </p>
            </form>
          )}

          {isOwner && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-missing/15 bg-missing-bg/50 p-4">
              <div>
                <p className="text-xs font-bold text-missing">Move to trash</p>
                <p className="mt-0.5 text-[11px] leading-5 text-muted">
                  Hide the calendar and its events. You can restore it from Trash or delete it
                  permanently there.
                </p>
              </div>
              <button
                type="button"
                onClick={handleTrash}
                disabled={movingToTrash}
                className="inline-flex items-center gap-1.5 rounded-full border border-missing/25 bg-surface px-4 py-2 text-xs font-bold text-missing transition hover:border-missing/50 disabled:opacity-60"
              >
                <Trash size={14} weight="bold" />
                {movingToTrash ? 'Moving…' : 'Move to trash'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}