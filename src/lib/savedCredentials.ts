const LEGACY_CREDENTIAL_STORAGE_KEY = 'to_uchiha_saved_login_v1';
const LEGACY_DEVICE_KEY_STORAGE = 'to_uchiha_device_key_v1';

export function clearSavedStudentCredential(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LEGACY_CREDENTIAL_STORAGE_KEY);
    localStorage.removeItem(LEGACY_DEVICE_KEY_STORAGE);
  } catch {
    // Ignore storage access errors
  }
}

