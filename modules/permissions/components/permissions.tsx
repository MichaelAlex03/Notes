'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { updateUsersRole } from '../server/permissions.actions'
import { withTimeout } from '../../shared/lib/lib'
import type { Changes, Roles, UserRole, UserRolesResults } from '../types/types'

interface PermissionProps {
    users: UserRolesResults;
    roles: Roles[];
    page: number;
    searchQuery: string | undefined;
    currentUserLevel: number
}

const AVATAR_COLORS = ['#8B5E3C', '#4A7C6F', '#6B5E8B', '#8B4A4A', '#4A6B8B', '#6B8B4A', '#8B6B4A', '#4A8B6B']
const ROLE_COLORS = ['#8B5E3C', '#4A7C6F', '#6B5E8B', '#4A6B8B', '#8B4A4A']

const getAvatarColor = (id: string): string => {
    let hash = 0
    for (let i = 0; i < id.length; i++) hash = id.charCodeAt(i) + ((hash << 5) - hash)
    return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

const Permissions = ({ users, roles, page, searchQuery, currentUserLevel }: PermissionProps) => {

    console.log(users)

    const [currentUsers, setCurrentUsers] = useState<UserRole[]>(users.users)
    const [search, setSearch] = useState<string>(searchQuery ?? '')
    // userId -> new roleId. Only holds roles that differ from the user's saved role.
    const [changes, setChanges] = useState<Map<string, string>>(new Map())
    const [isSaving, setIsSaving] = useState<boolean>(false)
    const [error, setError] = useState<string>('')
    const isMounted = useRef<boolean>(false)

    const searchParams = useSearchParams()
    const pathname = usePathname()
    const router = useRouter()

    const roleColor = new Map(roles.map((r, i) => [r.id, ROLE_COLORS[i % ROLE_COLORS.length]]))

    // Server re-fetches on param change / refresh and passes new props; keep local state in sync
    useEffect(() => {
        setCurrentUsers(users.users)
        setChanges(new Map())
    }, [users])

    useEffect(() => {
        if (!error) return
        const t = setTimeout(() => setError(''), 4000)
        return () => clearTimeout(t)
    }, [error])

    const navigate = (nextPage: number, nextSearch: string) => {
        const params = new URLSearchParams(searchParams.toString())
        params.set('page', String(nextPage))
        if (nextSearch.trim()) {
            params.set('searchQuery', nextSearch.trim())
        } else {
            params.delete('searchQuery')
        }
        router.push(`${pathname}?${params.toString()}`)
    }

    const confirmDiscard = () =>
        changes.size === 0 || window.confirm('You have unsaved role changes. Discard them?')

    // Debounce search -> URL. Skip the initial render so we don't navigate on mount.
    useEffect(() => {
        if (!isMounted.current) {
            isMounted.current = true
            return
        }
        if (search.trim() === (searchQuery ?? '').trim()) return

        const debounce = setTimeout(() => {
            if (!confirmDiscard()) return
            navigate(1, search)
        }, 1000)

        return () => clearTimeout(debounce)
    }, [search])

    const changeRole = (userId: string, newRoleId: string, originalRoleId: string | null) => {
        setChanges(prev => {
            const next = new Map(prev)
            if (newRoleId === originalRoleId) {
                next.delete(userId)
            } else {
                next.set(userId, newRoleId)
            }
            return next
        })
    }

    const handleSaveAll = async () => {
        if (changes.size === 0) return

        const userChanges: Changes[] = []
        for (const [userId, roleId] of changes) {
            userChanges.push({ user_id: userId, new_role_id: roleId })
        }

        setIsSaving(true)
        try {
            const result = await withTimeout(updateUsersRole(userChanges))
            if (!result.success) {
                setError(result.error || 'Unable to update users')
                return
            }

            setCurrentUsers(prev => prev.map(u =>
                changes.has(u.id) ? { ...u, role_id: changes.get(u.id)! } : u
            ))
            setChanges(new Map())
            router.refresh()
        } catch {
            setError('Unable to update users')
        } finally {
            setIsSaving(false)
        }
    }

    const goToPage = (nextPage: number) => {
        if (!confirmDiscard()) return
        navigate(nextPage, searchQuery ?? '')
    }

    return (
        <div style={{ flex: 1, background: '#FDFAF6', display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>

            {/* Topbar */}
            <div style={{ height: 56, padding: '0 24px', borderBottom: '1px solid #E8DDD0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, background: '#fff' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 14, fontWeight: 600, color: '#1C1510' }}>Permissions</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 5, fontSize: 10.5, fontWeight: 600, background: 'rgba(139,94,60,0.1)', color: '#8B5E3C' }}>⚑ Admin</span>
                </div>
            </div>

            {error && (
                <div style={{ margin: '12px 24px 0', padding: '10px 14px', background: 'rgba(192,57,43,0.07)', border: '1px solid rgba(192,57,43,0.2)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
                    <span style={{ fontSize: 12.5, color: '#C0392B', fontWeight: 500 }}>{error}</span>
                    <button onClick={() => setError('')} style={{ background: 'none', border: 'none', color: '#C0392B', cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: '0 2px', fontFamily: 'inherit' }}>×</button>
                </div>
            )}

            {/* Content */}
            <div style={{ padding: 24, flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
                <div style={{ background: '#fff', border: '1px solid #E8DDD0', borderRadius: 12, overflow: 'hidden', flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>

                    {/* Table header */}
                    <div style={{ padding: '14px 20px', borderBottom: '1px solid #E8DDD0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, gap: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: 13, fontWeight: 600, color: '#1C1510' }}>Users</span>
                            <span style={{ fontSize: 12, color: '#A89070' }}>{currentUsers.length} users</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <input
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="⌕  Search users…"
                                style={{ background: '#F2E8D6', border: '1px solid #E8DDD0', borderRadius: 7, padding: '6px 10px', fontFamily: 'inherit', fontSize: 12, color: '#6B5744', outline: 'none', width: 200 }}
                            />
                            {changes.size > 0 && (
                                <button
                                    onClick={() => setChanges(new Map())}
                                    disabled={isSaving}
                                    style={{ padding: '7px 12px', background: 'transparent', border: '1.5px solid #E8DDD0', borderRadius: 8, fontSize: 12, fontWeight: 600, color: '#6B5744', cursor: isSaving ? 'not-allowed' : 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
                                >
                                    Discard
                                </button>
                            )}
                            <button
                                onClick={handleSaveAll}
                                disabled={changes.size === 0 || isSaving}
                                style={{ padding: '7px 14px', background: changes.size === 0 || isSaving ? 'rgba(139,94,60,0.4)' : '#8B5E3C', border: 'none', borderRadius: 8, color: '#fff', fontSize: 12, fontWeight: 600, cursor: changes.size === 0 || isSaving ? 'not-allowed' : 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', transition: 'background 0.15s' }}
                            >
                                {isSaving ? 'Saving…' : changes.size > 0 ? `Save all (${changes.size})` : 'Save all'}
                            </button>
                        </div>
                    </div>

                    {/* User list */}
                    <div style={{ flex: 1, overflowY: 'auto' }}>
                        {currentUsers.length === 0 ? (
                            <div style={{ padding: 40, textAlign: 'center', fontSize: 13, color: '#A89070' }}>No users found.</div>
                        ) : currentUsers.map((u, i) => {
                            const initials = `${u.first_name[0] ?? ''}${u.last_name[0] ?? ''}`.toUpperCase()
                            const selectedRoleId = changes.get(u.id) ?? u.role_id
                            const isChanged = changes.has(u.id)
                            const isLocked = u.hierarchy_level >= currentUserLevel

                            return (
                                <UserRow key={u.id} isLast={i === currentUsers.length - 1}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                        <div style={{ width: 36, height: 36, borderRadius: '50%', background: getAvatarColor(u.id), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 600, color: '#fff', flexShrink: 0 }}>{initials}</div>
                                        <span style={{ fontSize: 13, fontWeight: 500, color: '#1C1510' }}>{u.first_name} {u.last_name}</span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                        <div title="Unsaved change" style={{ width: 6, height: 6, borderRadius: '50%', background: '#8B5E3C', flexShrink: 0, visibility: isChanged ? 'visible' : 'hidden' }} />
                                        <RoleSelect
                                            roles={roles}
                                            roleColor={roleColor}
                                            selectedRoleId={selectedRoleId}
                                            highlighted={isChanged}
                                            disabled={isLocked || isSaving}
                                            onSelect={roleId => changeRole(u.id, roleId, u.role_id)}
                                        />
                                    </div>
                                </UserRow>
                            )
                        })}
                    </div>

                    {/* Pagination */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '14px 20px', borderTop: '1px solid #E8DDD0', flexShrink: 0 }}>
                        <PageButton disabled={page <= 1 || isSaving} onClick={() => goToPage(page - 1)}>← Prev</PageButton>
                        <span style={{ fontSize: 12, color: '#A89070' }}>Page {page}</span>
                        <PageButton disabled={!users.has_more || isSaving} onClick={() => goToPage(page + 1)}>Next →</PageButton>
                    </div>
                </div>
            </div>
        </div>
    )
}

function UserRow({ isLast, children }: { isLast: boolean; children: React.ReactNode }) {
    const [hovered, setHovered] = useState(false)
    return (
        <div
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '13px 20px', borderBottom: isLast ? 'none' : '1px solid rgba(232,221,208,0.5)', background: hovered ? 'rgba(242,232,214,0.35)' : 'transparent', transition: 'background 0.1s' }}
        >
            {children}
        </div>
    )
}

function RoleSelect({
    roles,
    roleColor,
    selectedRoleId,
    highlighted,
    disabled,
    onSelect,
}: {
    roles: Roles[];
    roleColor: Map<string, string>;
    selectedRoleId: string | null;
    highlighted: boolean;
    disabled: boolean;
    onSelect: (roleId: string) => void;
}) {
    const [open, setOpen] = useState(false)
    const ref = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!open) return
        const handleClick = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
        }
        document.addEventListener('mousedown', handleClick)
        return () => document.removeEventListener('mousedown', handleClick)
    }, [open])

    const selected = roles.find(r => r.id === selectedRoleId)
    const label = selected?.name ?? (selectedRoleId ? 'Restricted' : 'No role')
    const active = open || highlighted

    return (
        <div ref={ref} style={{ position: 'relative' }}>
            <button
                type="button"
                disabled={disabled}
                onClick={() => setOpen(o => !o)}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '7px 12px', background: '#fff', border: `1.5px solid ${active ? '#8B5E3C' : '#E8DDD0'}`, boxShadow: active ? '0 0 0 3px rgba(139,94,60,0.12)' : 'none', borderRadius: 8, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.55 : 1, fontFamily: 'inherit', fontSize: 12.5, fontWeight: 500, color: '#1C1510', minWidth: 130, transition: 'border-color 0.15s, box-shadow 0.15s' }}
            >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7, textTransform: 'capitalize' }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: selected ? roleColor.get(selected.id) : '#A89070', flexShrink: 0 }} />
                    {label}
                </span>
                <span style={{ fontSize: 9, color: '#A89070', transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'none' }}>▼</span>
            </button>

            {open && (
                <div style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, background: '#fff', border: '1px solid #E8DDD0', borderRadius: 10, boxShadow: '0 8px 32px rgba(45,35,24,0.12)', minWidth: 160, zIndex: 100, overflow: 'hidden' }}>
                    {roles.map(r => (
                        <RoleOption
                            key={r.id}
                            name={r.name}
                            color={roleColor.get(r.id) ?? '#A89070'}
                            selected={r.id === selectedRoleId}
                            onClick={() => { onSelect(r.id); setOpen(false) }}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}

function RoleOption({ name, color, selected, onClick }: { name: string; color: string; selected: boolean; onClick: () => void }) {
    const [hovered, setHovered] = useState(false)
    return (
        <div
            onClick={onClick}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '9px 12px', cursor: 'pointer', fontSize: 12.5, color: '#1C1510', textTransform: 'capitalize', fontWeight: selected ? 600 : 400, background: selected ? 'rgba(139,94,60,0.07)' : hovered ? 'rgba(242,232,214,0.6)' : 'transparent' }}
        >
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: color, flexShrink: 0 }} />
            {name}
        </div>
    )
}

function PageButton({ disabled, onClick, children }: { disabled: boolean; onClick: () => void; children: React.ReactNode }) {
    return (
        <button
            disabled={disabled}
            onClick={onClick}
            style={{ padding: '5px 12px', background: '#fff', border: '1px solid #E8DDD0', borderRadius: 6, fontSize: 12, color: '#6B5744', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.4 : 1, fontFamily: 'inherit' }}
        >
            {children}
        </button>
    )
}

export default Permissions
