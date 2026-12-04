// Some browsers allow camera access while blocking persistent storage.
const sessionValues = new Map<string, string>();

export function getPreference(key: string) {
  if (sessionValues.has(key)) return sessionValues.get(key)!;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setPreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    sessionValues.delete(key);
    return true;
  } catch {
    sessionValues.set(key, value);
    return false;
  }
}
