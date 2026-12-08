'use server'

import { extractJwt } from "@/modules/shared/extract-jwt"
import { supabaseClient } from "@/supabase/client"
import { LoadRolesResults, UserRolesResults } from "../types/types"
import { supabaseAdmin } from "@/supabase/adminClient"


export const loadRoles = async (): Promise<LoadRolesResults[]> => {

    const client = supabaseClient(await extractJwt())

    // Query users role
    const { data: userRole, error: userRoleError } = await client
        .from('user_roles')
        .select('roles(name, hierarchy_level)')
        .single()

    if (!userRole || userRoleError) {
        throw new Error('Unable to fetch users role')
    }

    // Given users role only get the roles that below its role level
    const { data: roles, error: rolesError } = await client
        .from('roles')
        .select('name, id')
        .lt('hierarchy_level', userRole.roles.hierarchy_level)

    // !roles check is fine since the only people that can access page is admin (hierarchy_level 2) and above
    if (!roles || rolesError) {
        throw new Error('Unable to fetch roles')
    }

    return roles
}


export const getUsersRoles = async (page: number, searchQuery: string | null): Promise<UserRolesResults> => {

    const limit = 20;
    const offset = (page - 1) * limit
    const client = supabaseClient(await extractJwt())


    // id needed in order to account for possible duplicates in queries
    let query = supabaseAdmin
        .from('users')
        .select('id, first_name, last_name')
        .order('first_name')
        .order('last_name')
        .order('id')
        .range(offset, offset + limit + 1)

    if (searchQuery) {
        query = query.or(`first_name.eq.${searchQuery},last_name.eq.${searchQuery}`)
    }


    const { data: users, error: usersError } = await query

    if (usersError) {
        throw new Error('Unable to retrieve user data')
    }

    if (!users){
        return {
            users: [],
            has_more: false
        }
    }

    const hasMore: boolean = users.length > limit
    const data = hasMore ? users.slice(0, limit) : users

    let userIds = []
    userIds = data.map(u => u.id)

    const { data: userRoles, error: userRolesError } = await client
        .from('user_roles')
        .select('user_id, role_id, roles(hierarchy_level)')
        .in('user_id', userIds)

    if (userRolesError || !userRoles) {
        throw new Error('Unable to fetch user roles')
    }


    const userRoleToUser = new Map<string, { roleId: string, hierarchy_level: number }>()
    for (const user of userRoles) {
        userRoleToUser.set(user.user_id, { roleId: user.role_id, hierarchy_level: user.roles.hierarchy_level })
    }

    const newUsers = data.map((u) => ({
        id: u.id,
        first_name: u.first_name,
        last_name: u.last_name,
        role_id: userRoleToUser.get(u.id)?.roleId!,
        hierarchy_level: userRoleToUser.get(u.id)?.hierarchy_level!

    }))

    return {
        users: newUsers,
        has_more: hasMore,
    }
}

