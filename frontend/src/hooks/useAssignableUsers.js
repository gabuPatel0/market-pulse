import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import axiosClient from '../api/axiosClient';
import { CACHE_TIMES, queryKeys } from '../lib/queryClient';
import { useAuth } from './useAuth';

export function useAssignableUsers({
  enabled = true,
  allowedRoles = null,
  fallbackToSelf = false,
} = {}) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const isSalesManager = user?.role === 'Sales Manager';
  const rolesKey = allowedRoles ? allowedRoles.join(',') : '';

  const usersQuery = useQuery({
    queryKey: queryKeys.users.list({ status: 'active', limit: 100 }),
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/users', {
        params: { status: 'active', limit: 100 },
        signal,
      });
      return res.data.users || [];
    },
    enabled: Boolean(enabled && isAdmin),
    staleTime: CACHE_TIMES.STATIC_MS,
  });

  const teamsQuery = useQuery({
    queryKey: queryKeys.teams.all,
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/teams', { signal });
      return res.data.teams || [];
    },
    enabled: Boolean(enabled && isSalesManager),
    staleTime: CACHE_TIMES.STATIC_MS,
  });

  return useMemo(() => {
    if (!enabled || !user) return [];

    let rawUsers;
    if (isAdmin) {
      if (usersQuery.isError) {
        rawUsers = fallbackToSelf ? [user] : [];
      } else {
        rawUsers = usersQuery.data || [];
      }
    } else if (isSalesManager) {
      if (teamsQuery.isError) {
        rawUsers = fallbackToSelf ? [user] : [];
      } else if (teamsQuery.data) {
        const team = teamsQuery.data.find((t) => t.manager?.id === user.id);
        rawUsers = team ? [team.manager, ...(team.members || [])].filter(Boolean) : [user];
      } else {
        rawUsers = [];
      }
    } else {
      rawUsers = fallbackToSelf ? [user] : [];
    }

    if (!rolesKey) return rawUsers;
    const roleSet = new Set(rolesKey.split(','));
    return rawUsers.filter((u) => !u.role || roleSet.has(u.role));
  }, [
    enabled,
    user,
    isAdmin,
    isSalesManager,
    fallbackToSelf,
    rolesKey,
    usersQuery.data,
    usersQuery.isError,
    teamsQuery.data,
    teamsQuery.isError,
  ]);
}
