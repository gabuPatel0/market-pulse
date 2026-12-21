import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { CACHE_TIMES, queryKeys } from '../lib/queryClient';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { PaginationBar, TableSkeleton } from '../components/ui/TablePrimitives';
import { useToast } from '../hooks/useToast';

const ROLES = ['Admin', 'Sales Manager', 'Sales Representative', 'Marketing Manager'];
const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

const STATUS_BADGE = {
  pending: 'border-amber-300 bg-amber-50 text-amber-900',
  active: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  inactive: 'border-slate-200 bg-slate-100 text-slate-700',
};

export function AdminUsersPage() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleDrafts, setRoleDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [dismissedError, setDismissedError] = useState(null);

  useEffect(() => {
    if (searchInput === debouncedSearch) return undefined;
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  const queryParams = useMemo(() => {
    const params = { page, limit: 20 };
    if (statusFilter) params.status = statusFilter;
    if (roleFilter) params.role = roleFilter;
    const trimmed = debouncedSearch.trim();
    if (trimmed) params.search = trimmed;
    return params;
  }, [page, statusFilter, roleFilter, debouncedSearch]);

  const {
    data,
    isLoading: loading,
    error,
  } = useQuery({
    queryKey: queryKeys.users.list(queryParams),
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/users', { params: queryParams, signal });
      const list = res.data.users || [];
      return {
        users: list,
        pagination: res.data.pagination || { total: list.length, page: 1, limit: 20, pages: 1 },
      };
    },
    staleTime: CACHE_TIMES.STATIC_MS,
    placeholderData: keepPreviousData,
  });

  const users = data?.users || [];
  const pagination = data?.pagination || { total: 0, page: 1, limit: 20, pages: 1 };
  const loadError =
    error && error !== dismissedError ? error.message || 'Unable to load users' : '';

  const handleUpdateUser = async (targetUser, nextStatus) => {
    setSavingId(targetUser.id);
    const chosenRole = roleDrafts[targetUser.id] ?? targetUser.role ?? 'Sales Representative';

    try {
      const res = await axiosClient.patch(`/users/${targetUser.id}/approve`, {
        role: chosenRole,
        status: nextStatus,
      });
      const updated = res.data.user;
      queryClient.setQueryData(queryKeys.users.list(queryParams), (old) =>
        old
          ? {
              ...old,
              users: old.users.map((item) => (item.id === updated.id ? updated : item)),
            }
          : old
      );
      setRoleDrafts((prev) => {
        if (!(updated.id in prev)) return prev;
        const next = { ...prev };
        delete next[updated.id];
        return next;
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.teams.all });
      showToast({
        type: 'success',
        text: `${updated.name} set to ${updated.status} (${updated.role}).`,
      });
    } catch (err) {
      showToast({ type: 'error', text: err.message || 'Unable to update user' });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">
            User management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Approve pending registrations, assign roles, and manage workspace access.
          </p>
        </div>
        <span className="text-xs font-medium text-slate-500 tabular-nums">
          {pagination.total} total {pagination.total === 1 ? 'user' : 'users'}
        </span>
      </div>

      <NoticeBanner
        notice={loadError ? { type: 'error', text: loadError } : null}
        onDismiss={() => setDismissedError(error)}
      />

      <div className="mp-panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by user status">
            {STATUS_FILTERS.map((tab) => (
              <button
                key={tab.label}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab.value}
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === tab.value
                    ? 'bg-blue-700 text-white'
                    : 'bg-[#f1f4f8] text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="mp-select py-1.5"
            >
              <option value="">All roles</option>
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search users"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name or email…"
                className="mp-input w-full sm:w-60 pl-9 py-1.5"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th className="mp-th">User</th>
                <th className="mp-th">Status</th>
                <th className="mp-th">Role</th>
                <th className="mp-th text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <TableSkeleton rows={3} columns={['w-44', 'w-16', 'w-44', 'w-28']} />
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-500">
                    No users match the selected filters. Try clearing the status or search query.
                  </td>
                </tr>
              ) : (
                users.map((item) => {
                  const isBusy = savingId === item.id;
                  const draftRole = roleDrafts[item.id] ?? item.role ?? 'Sales Representative';
                  const roleChanged = item.role && draftRole !== item.role;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{item.name}</p>
                        <p className="text-xs text-slate-500">{item.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${
                            STATUS_BADGE[item.status] || STATUS_BADGE.inactive
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Role for ${item.name}`}
                          value={draftRole}
                          disabled={isBusy}
                          onChange={(e) =>
                            setRoleDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          className="mp-select py-1.5"
                        >
                          {ROLES.map((role) => (
                            <option key={role} value={role}>
                              {role}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {item.status !== 'active' ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleUpdateUser(item, 'active')}
                              className="mp-btn-primary px-3 py-1.5 text-xs"
                            >
                              {item.status === 'pending' ? 'Approve' : 'Activate'}
                            </button>
                          ) : (
                            <>
                              {roleChanged && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleUpdateUser(item, 'active')}
                                  className="mp-btn-primary px-3 py-1.5 text-xs"
                                >
                                  Save role
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleUpdateUser(item, 'inactive')}
                                className="mp-btn-secondary px-3 py-1.5 text-xs"
                              >
                                Deactivate
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          pagination={pagination}
          itemLabel="users"
          loading={loading}
          onPageChange={(nextPage) => setPage(nextPage)}
        />
      </div>
    </div>
  );
}
