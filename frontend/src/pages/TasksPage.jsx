import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CheckSquare, ListTodo, Pencil, Plus, Search, Square, Trash2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../hooks/useAuth';
import { useAssignableUsers } from '../hooks/useAssignableUsers';
import { useToast } from '../hooks/useToast';
import { CACHE_TIMES, queryKeys } from '../lib/queryClient';
import { TaskFormModal } from '../components/TaskFormModal';
import { ConfirmDialog } from '../components/ui/Modal';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { PaginationBar, TableSkeleton } from '../components/ui/TablePrimitives';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'overdue', label: 'Overdue' },
];

const STATUS_BADGE = {
  pending: 'border-slate-200 bg-slate-100 text-slate-800',
  in_progress: 'border-blue-200 bg-blue-50 text-blue-800',
  completed: 'border-emerald-300 bg-emerald-50 text-emerald-900',
};

const STATUS_LABEL = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export function TasksPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const canFilterAssignee = ['Admin', 'Sales Manager', 'Marketing Manager'].includes(user?.role);

  const assignees = useAssignableUsers();
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState('all');
  const [assignedToFilter, setAssignedToFilter] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dismissedError, setDismissedError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (search === debouncedSearch) return undefined;
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  const queryParams = useMemo(() => {
    const params = { page, limit: 20 };
    if (tab === 'overdue') {
      params.overdue = 'true';
    } else if (tab !== 'all') {
      params.status = tab;
    }
    if (assignedToFilter) params.assignedTo = assignedToFilter;
    const trimmed = debouncedSearch.trim();
    if (trimmed) params.search = trimmed;
    return params;
  }, [page, tab, assignedToFilter, debouncedSearch]);

  const {
    data,
    isLoading: loading,
    error,
  } = useQuery({
    queryKey: queryKeys.tasks.list(queryParams),
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/tasks', { params: queryParams, signal });
      return {
        tasks: res.data.tasks || [],
        pagination: res.data.pagination || { total: 0, page: 1, limit: 20, pages: 1 },
      };
    },
    staleTime: CACHE_TIMES.DYNAMIC_MS,
    placeholderData: keepPreviousData,
  });

  const tasks = data?.tasks || [];
  const pagination = data?.pagination || { total: 0, page: 1, limit: 20, pages: 1 };
  const loadError =
    error && error !== dismissedError ? error.message || 'Unable to load tasks' : '';

  const handleStatusChange = async (task, nextStatus) => {
    try {
      const res = await axiosClient.patch(`/tasks/${task.id}`, { status: nextStatus });
      const updated = res.data.task;
      queryClient.setQueryData(queryKeys.tasks.list(queryParams), (old) =>
        old ? { ...old, tasks: old.tasks.map((t) => (t.id === task.id ? updated : t)) } : old
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
    } catch (err) {
      showToast({ type: 'error', text: err.message || 'Unable to update task status' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await axiosClient.delete(`/tasks/${deleteTarget.id}`);
      showToast({ type: 'success', text: `Deleted task "${deleteTarget.title}".` });
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
    } catch (err) {
      showToast({ type: 'error', text: err.message || 'Unable to delete task' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">Tasks</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track follow-ups, due dates, and due-soon reminders across accounts and leads.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingTask(null);
            setModalOpen(true);
          }}
          className="mp-btn-primary self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add task</span>
        </button>
      </div>

      <NoticeBanner
        notice={loadError ? { type: 'error', text: loadError } : null}
        onDismiss={() => setDismissedError(error)}
      />

      <div className="mp-panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap gap-1.5"
            role="tablist"
            aria-label="Filter tasks by status"
          >
            {STATUS_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => {
                  setTab(t.key);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === t.key
                    ? 'bg-blue-700 text-white'
                    : 'bg-[#f1f4f8] text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {canFilterAssignee && assignees.length > 0 && (
              <select
                aria-label="Filter by assignee"
                value={assignedToFilter}
                onChange={(e) => {
                  setAssignedToFilter(e.target.value);
                  setPage(1);
                }}
                className="mp-select py-1.5"
              >
                <option value="">All assignees</option>
                {assignees.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            )}

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search tasks"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search task title…"
                className="mp-input w-full sm:w-56 pl-9 py-1.5"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th className="mp-th">Task</th>
                <th className="mp-th">Linked</th>
                <th className="mp-th">Assignee</th>
                <th className="mp-th">Due date</th>
                <th className="mp-th">Status</th>
                <th className="mp-th text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <TableSkeleton
                  rows={3}
                  columns={['w-44', 'w-32', 'w-28', 'w-28', 'w-24', 'w-32']}
                />
              ) : tasks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <ListTodo className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                    <p className="mt-2 text-sm font-medium text-slate-900">No tasks found</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Create a task or clear the active status and assignee filters.
                    </p>
                  </td>
                </tr>
              ) : (
                tasks.map((task) => {
                  const isOverdue =
                    task.status !== 'completed' && new Date(task.dueDate).getTime() < Date.now();
                  const canDelete =
                    user?.role === 'Admin' ||
                    user?.role === 'Sales Manager' ||
                    String(task.createdBy?.id || task.createdBy) === String(user?.id);

                  return (
                    <tr key={task.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleStatusChange(
                                task,
                                task.status === 'completed' ? 'pending' : 'completed'
                              )
                            }
                            aria-label={
                              task.status === 'completed'
                                ? `Reopen ${task.title}`
                                : `Mark ${task.title} complete`
                            }
                            className="rounded text-slate-400 hover:text-blue-700"
                          >
                            {task.status === 'completed' ? (
                              <CheckSquare
                                className="h-4 w-4 text-emerald-700"
                                aria-hidden="true"
                              />
                            ) : (
                              <Square className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                          <span
                            className={`font-medium ${
                              task.status === 'completed'
                                ? 'line-through text-slate-400'
                                : 'text-slate-900'
                            }`}
                          >
                            {task.title}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs space-y-0.5">
                        {task.company && (
                          <Link
                            to={`/companies/${task.company.id}`}
                            className="block font-medium text-blue-700 hover:underline"
                          >
                            {task.company.name}
                          </Link>
                        )}
                        {task.lead && (
                          <Link
                            to={`/leads/${task.lead.id}`}
                            className="block text-slate-600 hover:text-blue-700 hover:underline"
                          >
                            {task.lead.title}
                          </Link>
                        )}
                        {!task.company && !task.lead && <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{task.assignedTo?.name || '—'}</td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        <span
                          className={isOverdue ? 'font-semibold text-rose-700' : 'text-slate-600'}
                        >
                          {new Date(task.dueDate).toLocaleString('en-IN', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </span>
                        {isOverdue && (
                          <span className="ml-1.5 rounded border border-rose-300 bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-900">
                            Overdue
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Status for ${task.title}`}
                          value={task.status}
                          onChange={(e) => handleStatusChange(task, e.target.value)}
                          className={`rounded-md border px-2 py-1 text-xs font-medium ${STATUS_BADGE[task.status]}`}
                        >
                          {Object.entries(STATUS_LABEL).map(([val, label]) => (
                            <option key={val} value={val}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTask(task);
                              setModalOpen(true);
                            }}
                            aria-label={`Edit ${task.title}`}
                            className="mp-btn-secondary px-2.5 py-1 text-xs"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(task)}
                              aria-label={`Delete ${task.title}`}
                              className="mp-btn-danger px-2.5 py-1"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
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
          itemLabel="tasks"
          loading={loading}
          onPageChange={(nextPage) => setPage(nextPage)}
        />
      </div>

      <TaskFormModal
        isOpen={modalOpen}
        initialTask={editingTask}
        onClose={() => setModalOpen(false)}
        onSaved={(saved, isEdit) => {
          showToast({
            type: 'success',
            text: isEdit ? `Updated "${saved.title}".` : `Created "${saved.title}".`,
          });
          queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
          queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget ? `Delete "${deleteTarget.title}"?` : 'Delete task?'}
        description="This permanently removes the task and cancels any scheduled due-soon reminder."
        confirmLabel="Delete task"
        busy={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
