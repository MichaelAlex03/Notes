'use client'

import { useEffect, useRef, useState } from 'react'
import { updateUsersRole } from '../server/permissions.actions';
import { withTimeout } from '../../shared/lib/lib';
import { UserRole, type Changes, type LoadRolesResults, type Roles, type UserRolesResults } from '../types/types';
import { getUsersRoles } from '../server/permission.loader';

interface PermissionProps {
    users: UserRolesResults;
    roles: Roles[];
    page: number | undefined;
    searchQuery: string | undefined;
}


const Permissions = ({ users, roles, page, searchQuery }: PermissionProps) => {

    const [isUpdating, setIsUpdating] = useState<boolean>(false);
    const [currentUsers, setCurrentUsers] = useState<UserRole[]>(users.users);
    const [currentPage, setCurrentPage] = useState<number>(page ?? 1);
    const [search, setSearch] = useState<string>(searchQuery ?? '');
    const [hasMore, setHasMore] = useState<boolean>(users.has_more);
    const [changes, setChanges] = useState<Map<string, string>>(new Map())

    const handleUpdateUsersRole = async () => {

    }

}

