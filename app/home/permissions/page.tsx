
import { extractJwt } from '@/app/modules/shared/extract-jwt'
import { supabaseClient } from '@/supabase/client'
import { redirect } from 'next/navigation'
import { getUsersRoles, loadRoles, PermissionsHome } from '@/app/modules/permissions'
import { LoadRolesResults, SearchParamsSchema, UserRolesResults } from '@/app/modules/permissions/types/types'
import { Suspense } from 'react'
import { Skeleton } from '@mui/material'

interface PermissionProps {
    searchParams: Promise<{ page: number | undefined, searchQuery: string | undefined }>
}

const page = async ({ searchParams }: PermissionProps) => {

    const { page, searchQuery } = await searchParams


    // Runtime check of searchParams
    const data = SearchParamsSchema.safeParse({ page, searchQuery })
    if (!data.success) {
        redirect('/home')
    }

    const client = supabaseClient(await extractJwt())

    const { data: permissionCheck, error: permissionError } = await client.rpc('has_permission', {
        permission_name: 'permissions.manage'
    })

    const { data: currentUserHierarchy, error: userError } = await client
        .from('user_roles')
        .select('roles(hierarchy_level)')
        .single()

    if (!currentUserHierarchy || userError) {
        redirect('/home')
    }

    if (!permissionCheck || permissionError) {
        redirect('/home')
    }

    let users: UserRolesResults
    let roles: LoadRolesResults[]
    try {
        [users, roles] = await Promise.all([getUsersRoles(data.data.page, data.data.searchQuery ?? null), loadRoles()])
    } catch {
        redirect('/home')
    }

    return (
        <Suspense key={page} fallback={<Skeleton />}>
            <PermissionsHome users={users} roles={roles} page={data.data.page} searchQuery={data.data.searchQuery} currentUserLevel={currentUserHierarchy.roles.hierarchy_level} />
        </Suspense>
    )
}

export default page
