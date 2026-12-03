/**
 * Unique Device ID & Device-Bound Offline Pro License Engine for Filelinx
 */

const DEVICE_ID_STORAGE_KEY = 'filelinx_device_id';
const LICENSE_STATUS_KEY = 'filelinx_license_status';
const LICENSE_KEY_STORAGE = 'filelinx_activated_key';
const LICENSE_DEVICE_STORAGE = 'filelinx_activated_device';

// Unambiguous uppercase alphabet (excludes 0/O, 1/I/L)
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function generateFreshDeviceId(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let raw = '';
  for (let i = 0; i < 8; i++) {
    raw += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `FLX-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

/**
 * Returns the persistent unique Device ID for this installation.
 * Synchronizes between IndexedDB config.deviceId and localStorage so it never changes unexpectedly.
 */
export function getOrCreateDeviceId(persistedConfigId?: string): string {
  const cleanPersisted = (persistedConfigId || '').trim().toUpperCase();
  let stored = '';
  try {
    stored = (localStorage.getItem(DEVICE_ID_STORAGE_KEY) || '').trim().toUpperCase();
  } catch {
    // ignore storage restrictions
  }

  const chosen = cleanPersisted || stored || generateFreshDeviceId();
  try {
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, chosen);
  } catch {
    // ignore
  }
  return chosen;
}

/**
 * Computes a deterministic, device-bound offline Pro activation code from a Device ID.
 * Format: PRO-XXXX-XXXX
 */
export function computeDeviceProKey(deviceId: string): string {
  const normalized = deviceId.trim().toUpperCase();
  const seed = `FILELINX::PRO::${normalized}::IR1405`;

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + ((h1 >>> (i % 7)) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }

  h1 ^= h1 >>> 16;
  h1 = Math.imul(h1, 0x7feb352d) >>> 0;
  h2 ^= h2 >>> 15;
  h2 = Math.imul(h2, 0x846ca68b) >>> 0;

  const encode4 = (val: number): string => {
    let n = val >>> 0;
    let out = '';
    for (let i = 0; i < 4; i++) {
      out += ALPHABET[n % ALPHABET.length];
      n = Math.floor(n / ALPHABET.length) ^ ((val >>> (i * 5)) & 0xff);
    }
    return out;
  };

  return `PRO-${encode4(h1)}-${encode4(h2)}`;
}

/**
 * Verifies a submitted Pro activation code against this device's unique Device ID
 * (also accepts legacy agency-based key format for existing installations).
 */
export function verifyProLicenseKey(
  inputKey: string,
  deviceId: string,
  agencyName: string
): boolean {
  const clean = inputKey.trim().toUpperCase();
  if (!clean) return false;

  const expectedDeviceKey = computeDeviceProKey(deviceId);
  if (clean === expectedDeviceKey) return true;

  const legacyKey = `FLX-${(agencyName || 'مدیر سیستم').length * 7}-PRO`;
  return clean === legacyKey;
}

export function saveActivatedProLicense(licenseKey: string, deviceId: string): void {
  try {
    localStorage.setItem(LICENSE_STATUS_KEY, 'activated_pro');
    localStorage.setItem(LICENSE_KEY_STORAGE, licenseKey.trim().toUpperCase());
    localStorage.setItem(LICENSE_DEVICE_STORAGE, deviceId.trim().toUpperCase());
  } catch {
    // ignore
  }
}

export function isStoredProLicenseValid(deviceId: string, agencyName: string): boolean {
  try {
    if (localStorage.getItem(LICENSE_STATUS_KEY) !== 'activated_pro') return false;
    const savedKey = (localStorage.getItem(LICENSE_KEY_STORAGE) || '').trim().toUpperCase();
    const savedDevice = (localStorage.getItem(LICENSE_DEVICE_STORAGE) || '').trim().toUpperCase();
    if (!savedKey) return false;
    if (savedDevice && savedDevice !== deviceId.trim().toUpperCase()) return false;
    return verifyProLicenseKey(savedKey, deviceId, agencyName);
  } catch {
    return false;
  }
}
