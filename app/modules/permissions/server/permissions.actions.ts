'use server'

import { supabaseClient } from "@/supabase/client";
import { Changes } from "../types/types";
import { Json } from "@/supabase/database.types";
import { customSACaller } from "@/app/modules/authentication";

export const updateUsersRole = async (users: Changes[]) => {

    await customSACaller()
    const client = supabaseClient()

    // Pass to rpc function to make atomic
    const { error: updateUserRolesErr } = await client.rpc('update_user_roles', {
        new_user_roles: users as unknown as Json
    })

    if (updateUserRolesErr){
        return {
            success: false,
            error: 'Unable to update users'
        }
    }

    return {
        success: true,
        error: ''
    }
}