
import { extractJwt } from '@/modules/shared/extract-jwt'
import { supabaseClient } from '@/supabase/client'
import { redirect } from 'next/navigation'
import { getUsersRoles, loadRoles, PermissionsHome } from '@/modules/permissions'
import { LoadRolesResults, SearchParamsSchema, UserRolesResults } from '@/modules/permissions/types/types'
import { Suspense } from 'react'
import { Skeleton } from '@mui/material'

interface PermissionProps {
    searchParams: Promise<{ page: number | undefined, searchQuery: string | undefined }>
}

const page = async ({ searchParams }: PermissionProps) => {

    const { page, searchQuery } = await searchParams

    // Runtime check of searchParams
    const data = SearchParamsSchema.safeParse({ page, searchQuery })
    if (!data.success){
        redirect('/home')
    }

    const client = supabaseClient(await extractJwt())

    const { data: permissionCheck, error: permissionError } = await client.rpc('has_permission', {
        permission_name: 'permissions.manage'
    })

    if (!permissionCheck || permissionError) {
        redirect('/home')
    }

    let users: UserRolesResults
    let roles: LoadRolesResults[]
    try {
        [users, roles] = await Promise.all([getUsersRoles(page ?? 1, searchQuery ?? null), loadRoles()])
    } catch {
        redirect('/home')
    }

    return (
        <Suspense key={page} fallback={<Skeleton />}>
            <PermissionsHome users={users} roles={roles} page={page} />
        </Suspense>
    )
}

export default page
