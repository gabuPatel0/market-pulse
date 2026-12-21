import { QueryClient } from '@tanstack/react-query';

export const CACHE_TIMES = {
  STATIC_MS: 5 * 60 * 1000,
  CATALOG_MS: 2 * 60 * 1000,
  DYNAMIC_MS: 60 * 1000,
  GC_MS: 10 * 60 * 1000,
};

export const queryKeys = {
  companies: {
    all: ['companies'],
    list: (params = {}) => ['companies', 'list', params],
    detail: (id) => ['companies', 'detail', id],
    activities: (id, params = {}) => ['companies', 'detail', id, 'activities', params],
    notes: (id, params = {}) => ['companies', 'detail', id, 'notes', params],
  },
  contacts: {
    all: ['contacts'],
    list: (params = {}) => ['contacts', 'list', params],
  },
  leads: {
    all: ['leads'],
    list: (params = {}) => ['leads', 'list', params],
    detail: (id) => ['leads', 'detail', id],
  },
  campaigns: {
    all: ['campaigns'],
    list: (params = {}) => ['campaigns', 'list', params],
    detail: (id) => ['campaigns', 'detail', id],
  },
  tasks: {
    all: ['tasks'],
    list: (params = {}) => ['tasks', 'list', params],
  },
  activities: {
    all: ['activities'],
    list: (params = {}) => ['activities', 'list', params],
  },
  notes: {
    all: ['notes'],
    list: (params = {}) => ['notes', 'list', params],
  },
  teams: {
    all: ['teams'],
    list: (params = {}) => ['teams', 'list', params],
  },
  users: {
    all: ['users'],
    list: (params = {}) => ['users', 'list', params],
  },
  overview: {
    all: ['overview'],
  },
};

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: CACHE_TIMES.DYNAMIC_MS,
        gcTime: CACHE_TIMES.GC_MS,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
        retry: 1,
      },
    },
  });
}

export const queryClient = createQueryClient();
