export function getColyseusWsUrl(): string {
  return import.meta.env.VITE_COLYSEUS_URL || 'ws://127.0.0.1:2567';
}

/** HTTP origin for REST helpers (e.g. resolve-room). Derived from WS URL if unset. */
export function getColyseusHttpBase(): string {
  const explicit = import.meta.env.VITE_COLYSEUS_HTTP as string | undefined;
  if (explicit) {
    return explicit.replace(/\/$/, '');
  }
  const ws = getColyseusWsUrl();
  if (ws.startsWith('wss://')) {
    return `https://${ws.slice(6)}`;
  }
  if (ws.startsWith('ws://')) {
    return `http://${ws.slice(5)}`;
  }
  return ws;
}
