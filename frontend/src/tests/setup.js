import "@testing-library/jest-dom";

// Node.js 22+ exposes an experimental `localStorage` global that conflicts
// with jsdom's. Stub it with a simple in-memory implementation so all tests
// get a consistent, working localStorage.
const localStorageMock = (() => {
  let store = {};
  return {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null),
    setItem: (key, value) => { store[key] = String(value); },
    removeItem: (key) => { delete store[key]; },
    clear: () => { store = {}; },
    get length() { return Object.keys(store).length; },
    key: (n) => Object.keys(store)[n] ?? null,
  };
})();

Object.defineProperty(globalThis, "localStorage", {
  value: localStorageMock,
  writable: true,
});

// Reset localStorage between tests to avoid state leakage.
beforeEach(() => {
  localStorageMock.clear();
});
