import { useCallback, useEffect, useState } from 'react';
import { CheckSquare, Plus, Square } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { TaskFormModal } from './TaskFormModal';

export function TasksSection({ targetType, targetId }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const loadTasks = useCallback(async () => {
    if (!targetId) return;
    setLoading(true);
    try {
      const params = { limit: 10 };
      if (targetType === 'company') params.companyId = targetId;
      if (targetType === 'lead') params.leadId = targetId;
      const res = await axiosClient.get('/tasks', { params });
      setTasks(res.data.tasks || []);
    } catch {
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [targetType, targetId]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const toggleComplete = async (task) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      const res = await axiosClient.patch(`/tasks/${task.id}`, { status: nextStatus });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? res.data.task : t)));
    } catch {
      // Non-owner rep cannot mutate other rep task.
    }
  };

  return (
    <section className="mp-panel p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">Follow-up tasks</h2>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="mp-btn-secondary px-2.5 py-1 text-xs"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add task</span>
        </button>
      </div>

      {loading ? (
        <div className="mt-4 h-12 rounded bg-slate-100 animate-pulse" aria-hidden="true" />
      ) : tasks.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">No follow-up tasks scheduled yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 text-sm">
          {tasks.map((task) => {
            const isOverdue =
              task.status !== 'completed' && new Date(task.dueDate).getTime() < Date.now();
            return (
              <li key={task.id} className="py-2.5 flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleComplete(task)}
                  aria-label={
                    task.status === 'completed'
                      ? `Reopen task ${task.title}`
                      : `Complete task ${task.title}`
                  }
                  className="flex items-start gap-2.5 text-left min-w-0 group"
                >
                  {task.status === 'completed' ? (
                    <CheckSquare
                      className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Square
                      className="h-4 w-4 text-slate-400 group-hover:text-blue-700 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`font-medium truncate ${
                        task.status === 'completed'
                          ? 'line-through text-slate-400'
                          : 'text-slate-900'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {task.assignedTo?.name} ·{' '}
                      <span className={isOverdue ? 'text-rose-700 font-medium' : ''}>
                        {new Date(task.dueDate).toLocaleString('en-IN', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </span>
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <TaskFormModal
        isOpen={modalOpen}
        fixedCompanyId={targetType === 'company' ? targetId : undefined}
        fixedLeadId={targetType === 'lead' ? targetId : undefined}
        onClose={() => setModalOpen(false)}
        onSaved={() => loadTasks()}
      />
    </section>
  );
}
