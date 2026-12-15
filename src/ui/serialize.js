export function writeOnce(operation) {
  if (!globalThis.navigator?.locks?.request) {
    throw new Error('Open this panel in a browser that supports Web Locks before saving.');
  }
  return navigator.locks.request('evidence-recall:write', operation);
}
