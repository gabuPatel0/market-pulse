import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Contact as ContactIcon, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { CACHE_TIMES, queryKeys } from '../lib/queryClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { ContactFormModal } from '../components/ContactFormModal';
import { ConfirmDialog } from '../components/ui/Modal';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { PaginationBar, TableSkeleton } from '../components/ui/TablePrimitives';

const DEFAULT_PAGINATION = { total: 0, page: 1, limit: 15, pages: 1 };
const COMPANY_LIST_PARAMS = { limit: 100, sortBy: 'name', order: 'asc' };

export function ContactsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const canDelete = ['Admin', 'Sales Manager', 'Sales Representative'].includes(user?.role);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dismissedError, setDismissedError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const prevDebouncedSearchRef = useRef('');

  useEffect(() => {
    const timer = setTimeout(() => {
      const nextSearch = search.trim();
      if (prevDebouncedSearchRef.current !== nextSearch) {
        prevDebouncedSearchRef.current = nextSearch;
        setDebouncedSearch(nextSearch);
        setPage(1);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  const queryParams = useMemo(() => {
    const params = { page, limit: 15 };
    if (debouncedSearch) params.search = debouncedSearch;
    return params;
  }, [page, debouncedSearch]);

  const {
    data: contactsData,
    isLoading,
    isPlaceholderData,
    error: queryError,
  } = useQuery({
    queryKey: queryKeys.contacts.list(queryParams),
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/contacts', { params: queryParams, signal });
      return {
        contacts: res.data.contacts || [],
        pagination: res.data.pagination || DEFAULT_PAGINATION,
      };
    },
    staleTime: CACHE_TIMES.CATALOG_MS,
    placeholderData: keepPreviousData,
  });

  const { data: companies = [] } = useQuery({
    queryKey: queryKeys.companies.list(COMPANY_LIST_PARAMS),
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/companies', { params: COMPANY_LIST_PARAMS, signal });
      return res.data.companies || [];
    },
    staleTime: CACHE_TIMES.CATALOG_MS,
  });

  const contacts = contactsData?.contacts || [];
  const pagination = contactsData?.pagination || DEFAULT_PAGINATION;
  const loadError =
    queryError && queryError !== dismissedError
      ? queryError.message || 'Unable to load contacts'
      : '';

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await axiosClient.delete(`/contacts/${deleteTarget.id}`);
      showToast({ type: 'success', text: `Deleted ${deleteTarget.name}.` });
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.contacts.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
    } catch (err) {
      showToast({ type: 'error', text: err.message || 'Unable to delete contact' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">Contacts</h1>
          <p className="mt-1 text-sm text-slate-600">
            Decision makers and work emails linked to active customer companies.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingContact(null);
            setModalOpen(true);
          }}
          className="mp-btn-primary self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add contact</span>
        </button>
      </div>

      <NoticeBanner
        notice={loadError ? { type: 'error', text: loadError } : null}
        onDismiss={() => setDismissedError(queryError)}
      />

      <div className="mp-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 p-4 gap-3">
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search contacts"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or job title…"
              className="mp-input pl-9 py-1.5"
            />
          </div>
          <span className="hidden sm:inline text-xs font-medium text-slate-500 tabular-nums">
            {pagination.total} total
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th className="mp-th">Name</th>
                <th className="mp-th">Company</th>
                <th className="mp-th">Job title</th>
                <th className="mp-th">Email</th>
                <th className="mp-th">Phone</th>
                <th className="mp-th text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {isLoading ? (
                <TableSkeleton columns={['w-36', 'w-32', 'w-28', 'w-40', 'w-24', 'w-32']} />
              ) : contacts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <ContactIcon className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                    <p className="mt-2 text-sm font-medium text-slate-900">
                      {search.trim()
                        ? `No contacts matching "${search.trim()}"`
                        : 'No contacts yet'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {search.trim()
                        ? 'Clear your search query or add a new contact.'
                        : 'Add a decision maker under an active company to match website visitors.'}
                    </p>
                    {search.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          prevDebouncedSearchRef.current = '';
                          setSearch('');
                          setDebouncedSearch('');
                          setPage(1);
                        }}
                        className="mp-btn-secondary mt-3 text-xs px-3 py-1.5"
                      >
                        Clear search
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                contacts.map((ct) => {
                  const companyObj = typeof ct.company === 'object' ? ct.company : null;
                  return (
                    <tr key={ct.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 font-medium text-slate-900">{ct.name}</td>
                      <td className="px-4 py-3">
                        {companyObj ? (
                          <Link
                            to={`/companies/${companyObj.id}`}
                            className="font-medium text-blue-700 hover:underline"
                          >
                            {companyObj.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{ct.jobTitle || '—'}</td>
                      <td className="px-4 py-3 text-slate-700">{ct.email}</td>
                      <td className="px-4 py-3 text-slate-600 tabular-nums">{ct.phone || '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingContact(ct);
                              setModalOpen(true);
                            }}
                            aria-label={`Edit ${ct.name}`}
                            className="mp-btn-secondary px-2.5 py-1.5 text-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(ct)}
                              aria-label={`Delete ${ct.name}`}
                              className="mp-btn-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
          itemLabel="contacts"
          loading={isLoading || isPlaceholderData}
          onPageChange={(nextPage) => setPage(nextPage)}
        />
      </div>

      <ContactFormModal
        isOpen={modalOpen}
        initialContact={editingContact}
        companies={companies}
        onClose={() => setModalOpen(false)}
        onSaved={(saved, isEdit) => {
          showToast({
            type: 'success',
            text: isEdit ? `Updated ${saved.name}.` : `Added ${saved.name}.`,
          });
          queryClient.invalidateQueries({ queryKey: queryKeys.contacts.all });
          queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
          queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget ? `Delete ${deleteTarget.name}?` : 'Delete contact?'}
        description="Deleting this contact removes them from the CRM directory permanently."
        confirmLabel="Delete contact"
        busy={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
