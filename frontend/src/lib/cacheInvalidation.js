export const VALID_CACHE_RESOURCES = new Set([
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
]);

export function createInvalidationBatcher(queryClient, delayMs = 150) {
  const pending = new Set();
  let timer = null;

  const flush = () => {
    timer = null;
    if (pending.size === 0) return;
    const resources = [...pending];
    pending.clear();
    resources.forEach((resource) => {
      queryClient.invalidateQueries({ queryKey: [resource] });
    });
  };

  const schedule = (resources) => {
    if (!Array.isArray(resources) || resources.length === 0) return;
    let added = false;
    resources.forEach((resource) => {
      if (typeof resource === 'string' && VALID_CACHE_RESOURCES.has(resource)) {
        pending.add(resource);
        added = true;
      }
    });
    if (!added || timer !== null) return;
    timer = setTimeout(flush, delayMs);
  };

  const cancel = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    pending.clear();
  };

  return { schedule, flush, cancel };
}
