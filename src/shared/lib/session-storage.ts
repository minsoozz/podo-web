import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const isWeb = Platform.OS === 'web';

function canUseLocalStorage() {
  if (typeof localStorage === 'undefined') {
    return false;
  }

  try {
    const probeKey = '__seat_exchange_storage_probe__';
    localStorage.getItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

export async function getSessionValue(key: string): Promise<string | null> {
  if (isWeb) {
    if (!canUseLocalStorage()) {
      return null;
    }

    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  return SecureStore.getItemAsync(key);
}

export async function setSessionValue(key: string, value: string): Promise<void> {
  if (isWeb) {
    if (!canUseLocalStorage()) {
      return;
    }

    try {
      localStorage.setItem(key, value);
    } catch {
      return;
    }
    return;
  }

  await SecureStore.setItemAsync(key, value);
}

export async function deleteSessionValue(key: string): Promise<void> {
  if (isWeb) {
    if (!canUseLocalStorage()) {
      return;
    }

    try {
      localStorage.removeItem(key);
    } catch {
      return;
    }
    return;
  }

  await SecureStore.deleteItemAsync(key);
}
