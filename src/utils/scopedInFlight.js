// In-flight only, scoped to the exact authenticated session. No URL survives
// completion in this registry; sequential access always goes through RLS.
export function createScopedInFlight() {
  const pending = new Map();
  let generation = 0;
  return {
    clear() { generation++; pending.clear(); },
    run(scope, key, task) {
      if (!scope) return Promise.resolve().then(task);
      const id = JSON.stringify([scope, key]);
      const existing = pending.get(id);
      if (existing) return existing;
      const epoch = generation;
      let work;
      work = Promise.resolve().then(task).then(value => {
        if (epoch !== generation) throw new Error('Session or resource changed; please retry.');
        return value;
      }).finally(() => {
        if (pending.get(id) === work) pending.delete(id);
      });
      pending.set(id, work);
      return work;
    },
  };
}
