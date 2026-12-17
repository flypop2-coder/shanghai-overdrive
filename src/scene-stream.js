// A completed request can be mounted only while its geographic entry is wanted.
// Waiters follow the individual tile, including cancellation and failed loads.
export function spatialStream(load, concurrency) {
  let wanted = new Map(), closed = false;
  const live = new Map(), loading = new Set(), failures = new Map(), waiters = new Map();
  function settle(key, result) {
    for (const done of waiters.get(key) ?? []) done(result);
    waiters.delete(key);
  }
  function pump() {
    if (closed) return;
    for (const [key, entry] of wanted) {
      if (loading.size >= concurrency) break;
      if (live.has(key) || loading.has(key) || (failures.get(key) ?? 0) > performance.now()) continue;
      loading.add(key);
      const current = () => !closed && wanted.has(key);
      Promise.resolve().then(() => load(entry, current))
        .then((object) => {
          if (!object) return;
          if (!current()) { object.close(); return; }
          try {
            object.mount();
            live.set(key, object);
            failures.delete(key);
            settle(key, true);
          } catch (error) {
            object.close();
            throw error;
          }
        }).catch((error) => {
          if (current()) {
            failures.set(key, performance.now() + 3500);
            console.warn('上海地块未载入', key, error);
          }
          settle(key, false);
        }).finally(() => { loading.delete(key); pump(); });
    }
  }
  function set(entries) {
    wanted = new Map(entries.map((entry) => [entry.key, entry]));
    for (const [key, object] of live) if (!wanted.has(key)) {
      object.close();
      live.delete(key);
    }
    for (const key of waiters.keys()) if (!wanted.has(key)) settle(key, false);
    for (const key of failures.keys()) if (!wanted.has(key)) failures.delete(key);
    pump();
  }
  return {
    set,
    pending(key) {
      return wanted.has(key) && !live.has(key) && !failures.has(key);
    },
    ready(key) {
      if (live.has(key)) return Promise.resolve(true);
      if (closed || !wanted.has(key) || (failures.get(key) ?? 0) > performance.now()) return Promise.resolve(false);
      return new Promise((resolve) => {
        if (!waiters.has(key)) waiters.set(key, new Set());
        const list = waiters.get(key);
        const done = (result) => {
          clearTimeout(timer);
          list.delete(done);
          if (!list.size) waiters.delete(key);
          resolve(result);
        };
        // A stalled Wi-Fi request must not strand a car between two scenes.
        const timer = setTimeout(() => done(false), 8000);
        list.add(done);
      });
    },
    close() { closed = true; set([]); },
  };
}
