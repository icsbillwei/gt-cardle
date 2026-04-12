function stripTrailingSlashes(s: string): string {
  return s.replace(/\/+$/, '');
}

export function getColyseusWsUrl(): string {
  const raw = import.meta.env.VITE_COLYSEUS_URL || 'ws://127.0.0.1:2567';
  return stripTrailingSlashes(raw);
}

/** HTTP origin for REST helpers (e.g. resolve-room). Derived from WS URL if unset. */
export function getColyseusHttpBase(): string {
  const explicit = import.meta.env.VITE_COLYSEUS_HTTP as string | undefined;
  if (explicit) {
    return stripTrailingSlashes(explicit);
  }
  const ws = getColyseusWsUrl();
  if (ws.startsWith('wss://')) {
    return stripTrailingSlashes(`https://${ws.slice(6)}`);
  }
  if (ws.startsWith('ws://')) {
    return stripTrailingSlashes(`http://${ws.slice(5)}`);
  }
  return stripTrailingSlashes(ws);
}
