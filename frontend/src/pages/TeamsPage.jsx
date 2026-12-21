import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, UsersRound } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { CACHE_TIMES, queryKeys } from '../lib/queryClient';
import { ConfirmDialog } from '../components/ui/Modal';
import { TeamFormModal } from '../components/TeamFormModal';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { TableSkeleton } from '../components/ui/TablePrimitives';

export function TeamsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'Admin';

  const [dismissedError, setDismissedError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);

  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const {
    data: teams = [],
    isLoading: loading,
    error,
  } = useQuery({
    queryKey: queryKeys.teams.all,
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/teams', { signal });
      return res.data.teams || [];
    },
    staleTime: CACHE_TIMES.STATIC_MS,
  });

  const { data: managers = [] } = useQuery({
    queryKey: queryKeys.users.list({ status: 'active', role: 'Sales Manager', limit: 100 }),
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/users', {
        params: { status: 'active', role: 'Sales Manager', limit: 100 },
        signal,
      });
      return res.data.users || [];
    },
    enabled: isAdmin,
    staleTime: CACHE_TIMES.STATIC_MS,
  });

  const { data: reps = [] } = useQuery({
    queryKey: queryKeys.users.list({ status: 'active', role: 'Sales Representative', limit: 100 }),
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/users', {
        params: { status: 'active', role: 'Sales Representative', limit: 100 },
        signal,
      });
      return res.data.users || [];
    },
    enabled: isAdmin,
    staleTime: CACHE_TIMES.STATIC_MS,
  });

  const loadError =
    error && error !== dismissedError ? error.message || 'Unable to load teams' : '';

  const openCreateModal = () => {
    setEditingTeam(null);
    setModalOpen(true);
  };

  const openEditModal = (team) => {
    setEditingTeam(team);
    setModalOpen(true);
  };

  const handleSaved = async (message) => {
    showToast({ type: 'success', text: message });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.teams.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all }),
    ]);
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await axiosClient.delete(`/teams/${confirmDelete.id}`);
      const deletedName = confirmDelete.name;
      setConfirmDelete(null);
      showToast({ type: 'success', text: `Team "${deletedName}" deleted.` });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.teams.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.users.all }),
      ]);
    } catch (err) {
      showToast({ type: 'error', text: err.message || 'Unable to delete team' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">Sales teams</h1>
          <p className="mt-1 text-sm text-slate-600">
            Sales Managers oversee their assigned representatives across accounts and leads.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="mp-btn-primary self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add team</span>
          </button>
        )}
      </div>

      <NoticeBanner
        notice={loadError ? { type: 'error', text: loadError } : null}
        onDismiss={() => setDismissedError(error)}
      />

      <div className="mp-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th className="mp-th">Team</th>
                <th className="mp-th">Sales Manager</th>
                <th className="mp-th">Representatives</th>
                <th className="mp-th text-right">Members</th>
                {isAdmin && <th className="mp-th text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <TableSkeleton
                  rows={3}
                  columns={
                    isAdmin
                      ? ['w-36', 'w-44', 'w-52', 'w-12', 'w-32']
                      : ['w-36', 'w-44', 'w-52', 'w-12']
                  }
                />
              ) : teams.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 5 : 4} className="px-4 py-12 text-center">
                    <UsersRound className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                    <p className="mt-2 text-sm font-medium text-slate-900">No teams configured</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {isAdmin
                        ? 'Create a team to pair a Sales Manager with Sales Representatives.'
                        : 'An Administrator can create teams and assign members.'}
                    </p>
                  </td>
                </tr>
              ) : (
                teams.map((team) => (
                  <tr key={team.id} className="hover:bg-slate-50/70 align-top transition-colors">
                    <td className="px-4 py-3.5 font-medium text-slate-900">{team.name}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900">
                        {team.manager?.name || 'Unassigned'}
                      </p>
                      <p className="text-xs text-slate-500">{team.manager?.email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      {team.members?.length ? (
                        <div className="flex flex-wrap gap-1.5">
                          {team.members.map((rep) => (
                            <span
                              key={rep.id}
                              className="inline-flex items-center rounded-md border border-slate-200 bg-[#f1f4f8] px-2 py-0.5 text-xs text-slate-700"
                            >
                              {rep.name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">No representatives assigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-slate-700">
                      {team.memberCount}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(team)}
                            aria-label={`Edit ${team.name}`}
                            className="mp-btn-secondary px-2.5 py-1.5 text-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(team)}
                            aria-label={`Delete ${team.name}`}
                            className="mp-btn-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <TeamFormModal
        isOpen={modalOpen}
        editingTeam={editingTeam}
        managers={managers}
        reps={reps}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title={confirmDelete ? `Delete team ${confirmDelete.name}?` : 'Delete team?'}
        description="Deleting this team clears team assignments for its manager and representatives."
        confirmLabel="Delete team"
        busy={deleting}
        onConfirm={handleDelete}
        onClose={() => setConfirmDelete(null)}
      />
    </div>
  );
}
