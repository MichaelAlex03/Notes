import { z } from "zod/v4"

export interface LoadRolesResults {
    id: string
    name: string
}

// Made so we dont couple the props type with output type (LoadRolesResults)
export interface Roles {
    id: string
    name: string
}

export interface UserRole {
    id: string;
    first_name: string;
    last_name: string;
    role_id: string | null;
    hierarchy_level: number
}


export interface UserRolesResults {
    users: UserRole[]
    has_more: boolean
}

export interface Changes {
    user_id: string
    new_role_id: string
}


export const SearchParamsSchema = z.object({
    page: z.string().optional().transform((val, ctx) => {
        const trimmed = val?.trim();
        const parsed = Number(trimmed);

        // Any non valid numbers set page to one
        if (!Number.isFinite(parsed)) {
            return 1;
        }

        return parsed;
    }),
    searchQuery: z.string().optional()
})



