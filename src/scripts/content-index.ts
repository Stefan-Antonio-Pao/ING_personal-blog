import { isCommandIndexRecord, type CommandIndexRecord } from '../lib/command-index';

const requests = new Map<string, Promise<CommandIndexRecord[]>>();

/** Search and link previews share one download, parse and validation per locale. */
export function loadContentIndex(endpoint: string) {
  const cached = requests.get(endpoint);
  if (cached) return cached;
  const request = fetch(endpoint, { headers: { accept: 'application/json' } })
    .then((response) => {
      if (!response.ok) throw new Error(`Content index returned ${response.status}`);
      return response.json() as Promise<unknown>;
    })
    .then((value) => {
      if (!Array.isArray(value) || !value.every(isCommandIndexRecord)) throw new Error('Content index is invalid');
      return value as CommandIndexRecord[];
    })
    .catch((error: unknown) => {
      requests.delete(endpoint);
      throw error;
    });
  requests.set(endpoint, request);
  return request;
}
