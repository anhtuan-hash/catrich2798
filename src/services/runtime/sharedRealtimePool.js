// Pool only identical subscriptions. Each logical subscriber keeps its own
// callback and cleanup; an old unsubscribe cannot remove a newer subscriber.
export function createSharedRealtimePool({ open, close, onEvent, onError = () => {} }) {
  const groups = new Map();
  let serial = 0;
  return {
    get size() { return groups.size; },
    subscribe(signature, key, callback) {
      let group = groups.get(signature);
      if (!group) {
        group = { listeners: new Map(), channel: null };
        groups.set(signature, group);
        try {
          group.channel = open(signature, payload => {
            if (groups.get(signature) !== group) return;
            onEvent?.(signature, payload);
            for (const listener of [...group.listeners.values()]) {
              try { listener.callback?.(payload); } catch (error) { onError(error); }
            }
          }, ++serial);
        } catch (error) {
          groups.delete(signature);
          throw error;
        }
      }
      const listener = { callback };
      group.listeners.set(key, listener);
      return () => {
        if (groups.get(signature) !== group || group.listeners.get(key) !== listener) return;
        group.listeners.delete(key);
        if (!group.listeners.size) {
          groups.delete(signature);
          close(group.channel);
        }
      };
    },
  };
}
