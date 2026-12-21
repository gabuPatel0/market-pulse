import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Archive, Building2, Flame, Pencil, Plus, Search } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { CACHE_TIMES, queryKeys } from '../lib/queryClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { CompanyFormModal } from '../components/CompanyFormModal';
import { ConfirmDialog } from '../components/ui/Modal';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { PaginationBar, TableSkeleton } from '../components/ui/TablePrimitives';
import { getIntentTier, INTENT_TIERS, SIZE_BADGE_CLASSES } from '../utils/companyMeta';

const SIZE_TABS = ['All', 'Small', 'Medium', 'Large'];
const INTENT_FILTERS = [
  { value: 'All', label: 'All intent' },
  { value: 'High', label: `High (${INTENT_TIERS.High.min}+)` },
  { value: 'Medium', label: `Medium (${INTENT_TIERS.Medium.range})` },
  { value: 'Low', label: `Low (${INTENT_TIERS.Low.range})` },
];
const SORT_OPTIONS = [
  { value: 'intentScore:desc', label: 'Intent Score (High to Low)' },
  { value: 'intentScore:asc', label: 'Intent Score (Low to High)' },
  { value: 'name:asc', label: 'Name (A–Z)' },
  { value: 'name:desc', label: 'Name (Z–A)' },
  { value: 'employeeCount:desc', label: 'Employees (High to Low)' },
  { value: 'createdAt:desc', label: 'Recently added' },
];
const DEFAULT_PAGINATION = { total: 0, page: 1, limit: 15, pages: 1 };

export function CompaniesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const canArchive = ['Admin', 'Sales Manager'].includes(user?.role);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sizeFilter, setSizeFilter] = useState('All');
  const [intentFilter, setIntentFilter] = useState('All');
  const [industryFilter, setIndustryFilter] = useState('');
  const [debouncedIndustry, setDebouncedIndustry] = useState('');
  const [sortOption, setSortOption] = useState('intentScore:desc');
  const [dismissedError, setDismissedError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiving, setArchiving] = useState(false);

  const prevDebouncedRef = useRef({ search: '', industry: '' });

  useEffect(() => {
    const timer = setTimeout(() => {
      const nextSearch = search.trim();
      const nextIndustry = industryFilter.trim();
      const changed =
        prevDebouncedRef.current.search !== nextSearch ||
        prevDebouncedRef.current.industry !== nextIndustry;
      if (changed) {
        prevDebouncedRef.current = { search: nextSearch, industry: nextIndustry };
        setDebouncedSearch(nextSearch);
        setDebouncedIndustry(nextIndustry);
        setPage(1);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [search, industryFilter]);

  const queryParams = useMemo(() => {
    const [sortBy, order] = sortOption.split(':');
    const params = { page, limit: 15, sortBy, order };
    if (debouncedSearch) params.search = debouncedSearch;
    if (sizeFilter !== 'All') params.size = sizeFilter;
    if (intentFilter !== 'All' && INTENT_TIERS[intentFilter]) {
      params.minIntentScore = INTENT_TIERS[intentFilter].min;
      if (intentFilter !== 'High') {
        params.maxIntentScore = INTENT_TIERS[intentFilter].max;
      }
    }
    if (debouncedIndustry) params.industry = debouncedIndustry;
    return params;
  }, [page, sortOption, debouncedSearch, sizeFilter, intentFilter, debouncedIndustry]);

  const {
    data,
    isLoading,
    isPlaceholderData,
    error: queryError,
  } = useQuery({
    queryKey: queryKeys.companies.list(queryParams),
    queryFn: async ({ signal }) => {
      const res = await axiosClient.get('/companies', { params: queryParams, signal });
      return {
        companies: res.data.companies || [],
        pagination: res.data.pagination || DEFAULT_PAGINATION,
      };
    },
    staleTime: CACHE_TIMES.CATALOG_MS,
    placeholderData: keepPreviousData,
  });

  const companies = data?.companies || [];
  const pagination = data?.pagination || DEFAULT_PAGINATION;
  const loadError =
    queryError && queryError !== dismissedError
      ? queryError.message || 'Unable to load companies'
      : '';

  const handleSaved = (company, isEdit) => {
    showToast({
      type: 'success',
      text: isEdit ? `Updated ${company.name}.` : `Added ${company.name} (${company.size}).`,
    });
    queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await axiosClient.delete(`/companies/${archiveTarget.id}`);
      showToast({ type: 'success', text: `${archiveTarget.name} archived.` });
      setArchiveTarget(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.contacts.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.leads.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.overview.all });
    } catch (err) {
      showToast({ type: 'error', text: err.message || 'Unable to archive company' });
    } finally {
      setArchiving(false);
    }
  };

  const hasFilters = Boolean(
    search.trim() || sizeFilter !== 'All' || intentFilter !== 'All' || industryFilter.trim()
  );

  const clearFilters = () => {
    prevDebouncedRef.current = { search: '', industry: '' };
    setSearch('');
    setDebouncedSearch('');
    setSizeFilter('All');
    setIntentFilter('All');
    setIndustryFilter('');
    setDebouncedIndustry('');
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">Companies</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track target accounts, firmographic size, and backend-scored buying intent.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingCompany(null);
            setModalOpen(true);
          }}
          className="mp-btn-primary self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add company</span>
        </button>
      </div>

      <NoticeBanner
        notice={loadError ? { type: 'error', text: loadError } : null}
        onDismiss={() => setDismissedError(queryError)}
      />

      <div className="mp-panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap gap-1.5"
            role="tablist"
            aria-label="Filter by company size"
          >
            {SIZE_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={sizeFilter === tab}
                onClick={() => {
                  setSizeFilter(tab);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  sizeFilter === tab
                    ? 'bg-blue-700 text-white'
                    : 'bg-[#f1f4f8] text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search companies"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, industry, city…"
                className="mp-input w-full sm:w-52 pl-9 py-1.5"
              />
            </div>

            <input
              type="text"
              aria-label="Filter by industry"
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value)}
              placeholder="Industry…"
              className="mp-input w-full sm:w-32 py-1.5"
            />

            <select
              aria-label="Filter by intent tier"
              value={intentFilter}
              onChange={(e) => {
                setIntentFilter(e.target.value);
                setPage(1);
              }}
              className="mp-select py-1.5"
            >
              {INTENT_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort companies"
              value={sortOption}
              onChange={(e) => {
                setSortOption(e.target.value);
                setPage(1);
              }}
              className="mp-select py-1.5"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th className="mp-th">Company</th>
                <th className="mp-th">Industry</th>
                <th className="mp-th">Size</th>
                <th className="mp-th text-right">Employees</th>
                <th className="mp-th">Buying Intent</th>
                <th className="mp-th text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {isLoading ? (
                <TableSkeleton columns={['w-44', 'w-28', 'w-16', 'w-14', 'w-24', 'w-32']} />
              ) : companies.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <Building2 className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                    <p className="mt-2 text-sm font-medium text-slate-900">
                      {hasFilters ? 'No matching companies' : 'No companies yet'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {hasFilters
                        ? 'Try clearing your active search, size, or intent filters.'
                        : 'Create your first target company to track contacts, leads, and intent.'}
                    </p>
                    {hasFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="mp-btn-secondary mt-3 text-xs px-3 py-1.5"
                      >
                        Clear filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                companies.map((co) => {
                  const intent = getIntentTier(co.intentScore);
                  return (
                    <tr key={co.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <Link
                          to={`/companies/${co.id}`}
                          className="font-medium text-blue-700 hover:underline"
                        >
                          {co.name}
                        </Link>
                        {(co.city || co.country) && (
                          <p className="text-xs text-slate-500">
                            {[co.city, co.country].filter(Boolean).join(', ')}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{co.industry}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${
                            SIZE_BADGE_CLASSES[co.size] || SIZE_BADGE_CLASSES.Small
                          }`}
                        >
                          {co.size}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {co.employeeCount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums ${intent.classes}`}
                        >
                          {intent.label === 'High' && (
                            <Flame className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{co.intentScore}</span>
                          <span>·</span>
                          <span>{intent.label}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCompany(co);
                              setModalOpen(true);
                            }}
                            aria-label={`Edit ${co.name}`}
                            className="mp-btn-secondary px-2.5 py-1.5 text-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          {canArchive && (
                            <button
                              type="button"
                              onClick={() => setArchiveTarget(co)}
                              aria-label={`Archive ${co.name}`}
                              className="mp-btn-danger"
                            >
                              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Archive</span>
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
          itemLabel="companies"
          loading={isLoading || isPlaceholderData}
          onPageChange={(nextPage) => setPage(nextPage)}
        />
      </div>

      <CompanyFormModal
        isOpen={modalOpen}
        initialCompany={editingCompany}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        title={archiveTarget ? `Archive ${archiveTarget.name}?` : 'Archive company?'}
        description="The company is hidden from active lists while preserving its contacts, leads, and tracked activity history."
        confirmLabel="Archive company"
        busy={archiving}
        onConfirm={handleArchive}
        onClose={() => setArchiveTarget(null)}
      />
    </div>
  );
}
