import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { CACHE_TIMES, createQueryClient, queryKeys } from './queryClient';
import { VALID_CACHE_RESOURCES, createInvalidationBatcher } from './cacheInvalidation';

afterEach(() => {
  vi.useRealTimers();
});

describe('queryClient defaults and cache keys', () => {
  it('defines tiered cache freshness windows', () => {
    expect(CACHE_TIMES.STATIC_MS).toBe(5 * 60 * 1000);
    expect(CACHE_TIMES.CATALOG_MS).toBe(2 * 60 * 1000);
    expect(CACHE_TIMES.DYNAMIC_MS).toBe(60 * 1000);
    expect(CACHE_TIMES.GC_MS).toBe(10 * 60 * 1000);
  });

  it('configures sensible defaults on createQueryClient', () => {
    const qc = createQueryClient();
    const defaults = qc.getDefaultOptions().queries;
    expect(defaults.staleTime).toBe(CACHE_TIMES.DYNAMIC_MS);
    expect(defaults.gcTime).toBe(CACHE_TIMES.GC_MS);
    expect(defaults.refetchOnWindowFocus).toBe(false);
    expect(defaults.refetchOnReconnect).toBe(true);
    expect(defaults.retry).toBe(1);
  });

  it('scopes list and detail keys under shared resource root prefixes', () => {
    expect(queryKeys.companies.all).toEqual(['companies']);
    expect(queryKeys.companies.list({ page: 1 })).toEqual(['companies', 'list', { page: 1 }]);
    expect(queryKeys.companies.detail('c1')).toEqual(['companies', 'detail', 'c1']);
    expect(queryKeys.leads.all).toEqual(['leads']);
    expect(queryKeys.leads.list({ viewMode: 'board' })).toEqual([
      'leads',
      'list',
      { viewMode: 'board' },
    ]);
    expect(queryKeys.leads.detail('l1')).toEqual(['leads', 'detail', 'l1']);
    expect(queryKeys.contacts.list({ page: 2 })).toEqual(['contacts', 'list', { page: 2 }]);
    expect(queryKeys.campaigns.detail('camp1')).toEqual(['campaigns', 'detail', 'camp1']);
    expect(queryKeys.tasks.list({ status: 'pending' })).toEqual([
      'tasks',
      'list',
      { status: 'pending' },
    ]);
    expect(queryKeys.activities.list({ page: 1 })).toEqual(['activities', 'list', { page: 1 }]);
    expect(queryKeys.teams.all).toEqual(['teams']);
    expect(queryKeys.users.list({ status: 'active' })).toEqual([
      'users',
      'list',
      { status: 'active' },
    ]);
    expect(queryKeys.overview.all).toEqual(['overview']);
  });
});

describe('createInvalidationBatcher', () => {
  it('batches burst duplicate resources into one invalidation per resource', () => {
    vi.useFakeTimers();
    const qc = createQueryClient();
    const spy = vi.spyOn(qc, 'invalidateQueries');
    const batcher = createInvalidationBatcher(qc, 150);

    batcher.schedule(['leads', 'companies']);
    batcher.schedule(['leads', 'overview', 'unknown_resource', '']);

    expect(spy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(149);
    expect(spy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(spy).toHaveBeenCalledTimes(3);
    expect(spy).toHaveBeenCalledWith({ queryKey: ['leads'] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['companies'] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['overview'] });
  });

  it('ignores empty or invalid inputs and cancels pending flushes cleanly', () => {
    vi.useFakeTimers();
    const qc = createQueryClient();
    const spy = vi.spyOn(qc, 'invalidateQueries');
    const batcher = createInvalidationBatcher(qc, 150);

    batcher.schedule(null);
    batcher.schedule([]);
    batcher.schedule(['not-a-resource']);
    vi.advanceTimersByTime(200);
    expect(spy).not.toHaveBeenCalled();

    batcher.schedule(['tasks']);
    batcher.cancel();
    vi.advanceTimersByTime(200);
    expect(spy).not.toHaveBeenCalled();
  });

  it('includes every supported MarketPulse cache resource', () => {
    for (const key of [
      'leads',
      'companies',
      'contacts',
      'campaigns',
      'tasks',
      'activities',
      'teams',
      'users',
      'notes',
      'overview',
    ]) {
      expect(VALID_CACHE_RESOURCES.has(key)).toBe(true);
    }
  });
});

describe('TanStack Query caching & invalidation behavior', () => {
  it('serves cached data on remount without refetching while fresh, then refetches on invalidation', async () => {
    const qc = createQueryClient();
    const fetcher = vi.fn().mockResolvedValueOnce({ name: 'Acme v1' }).mockResolvedValueOnce({
      name: 'Acme v2',
    });

    function SampleView() {
      const { data, isLoading } = useQuery({
        queryKey: queryKeys.companies.list({ page: 1 }),
        queryFn: fetcher,
        staleTime: CACHE_TIMES.CATALOG_MS,
      });
      if (isLoading) return <div>Loading...</div>;
      return <div data-testid="company-name">{data.name}</div>;
    }

    const first = render(
      <QueryClientProvider client={qc}>
        <SampleView />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('company-name').textContent).toBe('Acme v1');
    });
    expect(fetcher).toHaveBeenCalledTimes(1);

    // Unmount and remount simulates navigating away and back to Companies
    first.unmount();
    render(
      <QueryClientProvider client={qc}>
        <SampleView />
      </QueryClientProvider>
    );

    expect(screen.getByTestId('company-name').textContent).toBe('Acme v1');
    expect(fetcher).toHaveBeenCalledTimes(1);

    // Simulate Socket.IO cache:invalidate event
    const batcher = createInvalidationBatcher(qc, 0);
    await act(async () => {
      batcher.schedule(['companies']);
      await new Promise((r) => setTimeout(r, 10));
    });

    await waitFor(() => {
      expect(screen.getByTestId('company-name').textContent).toBe('Acme v2');
    });
    expect(fetcher).toHaveBeenCalledTimes(2);

    // Simulate logout cache wipe for RBAC safety
    qc.clear();
    expect(qc.getQueryData(queryKeys.companies.list({ page: 1 }))).toBeUndefined();
  });
});
