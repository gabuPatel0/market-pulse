import { useEffect, useMemo, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { useAuth } from './useAuth';

export function useAssignableUsers({
  enabled = true,
  allowedRoles = null,
  fallbackToSelf = false,
} = {}) {
  const { user } = useAuth();
  const [rawUsers, setRawUsers] = useState([]);
  const rolesKey = allowedRoles ? allowedRoles.join(',') : '';

  useEffect(() => {
    if (!enabled || !user) return undefined;

    let active = true;

    if (user.role === 'Admin') {
      axiosClient
        .get('/users', { params: { status: 'active', limit: 100 } })
        .then((res) => {
          if (active) setRawUsers(res.data.users || []);
        })
        .catch(() => {
          if (active) setRawUsers(fallbackToSelf ? [user] : []);
        });
    } else if (user.role === 'Sales Manager') {
      axiosClient
        .get('/teams')
        .then((res) => {
          if (!active) return;
          const team = (res.data.teams || []).find((t) => t.manager?.id === user.id);
          setRawUsers(team ? [team.manager, ...(team.members || [])].filter(Boolean) : [user]);
        })
        .catch(() => {
          if (active) setRawUsers(fallbackToSelf ? [user] : []);
        });
    } else {
      setRawUsers(fallbackToSelf ? [user] : []);
    }

    return () => {
      active = false;
    };
  }, [enabled, user, fallbackToSelf]);

  return useMemo(() => {
    if (!user) return [];
    if (!rolesKey) return rawUsers;
    const roleSet = new Set(rolesKey.split(','));
    return rawUsers.filter((u) => !u.role || roleSet.has(u.role));
  }, [user, rawUsers, rolesKey]);
}
