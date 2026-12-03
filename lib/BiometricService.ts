// lib/BiometricService.ts
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export type BiometricType = 'Face ID' | 'Touch ID' | 'Fingerprint' | 'Biometrics' | 'None';

export interface BiometricStatus {
  hasHardware: boolean;
  isEnrolled: boolean;
  biometricType: BiometricType;
  available: boolean;
}

const KEY_SECURE_TXN_PIN = 'secure_user_transaction_pin';
const KEY_SECURE_LOCK_PIN = 'secure_user_lock_pin';
const KEY_PREF_BIO_TXN = 'pref_biometric_transaction_enabled';
const KEY_PREF_BIO_LOGIN = 'pref_biometric_login_enabled';

class BiometricService {
  /**
   * Inspect device hardware and return whether biometrics are available,
   * enrolled, and what type (Face ID, Touch ID, or Fingerprint).
   */
  async getStatus(): Promise<BiometricStatus> {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();

      let biometricType: BiometricType = 'None';
      if (hasHardware) {
        if (Platform.OS === 'ios') {
          if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
            biometricType = 'Face ID';
          } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
            biometricType = 'Touch ID';
          } else {
            biometricType = 'Biometrics';
          }
        } else {
          // Android and other platforms
          if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
            biometricType = 'Fingerprint';
          } else if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
            biometricType = 'Face ID';
          } else {
            biometricType = 'Fingerprint';
          }
        }
      }

      return {
        hasHardware,
        isEnrolled,
        biometricType,
        available: hasHardware && isEnrolled,
      };
    } catch {
      return {
        hasHardware: false,
        isEnrolled: false,
        biometricType: 'None',
        available: false,
      };
    }
  }

  /**
   * Prompt user for native biometric authentication (Face ID / Fingerprint).
   */
  async promptBiometric(promptMessage: string = 'Authenticate to continue'): Promise<boolean> {
    try {
      const { available } = await this.getStatus();
      if (!available) return false;

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage,
        cancelLabel: 'Cancel',
        fallbackLabel: 'Use PIN or Password',
        disableDeviceFallback: false,
      });

      return result.success;
    } catch {
      return false;
    }
  }

  // -------------------------------------------------------------
  // Secure Transaction PIN for Biometric Authorization Bridge
  // -------------------------------------------------------------

  async saveSecureTransactionPin(pin: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(KEY_SECURE_TXN_PIN, pin);
      await this.setBiometricTransactionEnabled(true);
    } catch (e) {
      console.warn('Failed to save secure PIN to keychain:', e);
    }
  }

  async getSecureTransactionPin(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(KEY_SECURE_TXN_PIN);
    } catch {
      return null;
    }
  }

  async clearSecureTransactionPin(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(KEY_SECURE_TXN_PIN);
      await this.setBiometricTransactionEnabled(false);
    } catch {}
  }

  async isBiometricTransactionEnabled(): Promise<boolean> {
    try {
      const val = await AsyncStorage.getItem(KEY_PREF_BIO_TXN);
      if (val === null) {
        // Defaults to true if secure pin exists and biometrics available
        const pin = await this.getSecureTransactionPin();
        return Boolean(pin);
      }
      return val === 'true';
    } catch {
      return false;
    }
  }

  async setBiometricTransactionEnabled(enabled: boolean): Promise<void> {
    try {
      await AsyncStorage.setItem(KEY_PREF_BIO_TXN, enabled ? 'true' : 'false');
    } catch {}
  }

  // -------------------------------------------------------------
  // Session Quick Lock PIN & Preferences
  // -------------------------------------------------------------

  async saveLockPin(pin: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(KEY_SECURE_LOCK_PIN, pin);
    } catch (e) {
      console.warn('Failed to save lock PIN:', e);
    }
  }

  async getLockPin(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(KEY_SECURE_LOCK_PIN);
    } catch {
      return null;
    }
  }

  async clearLockPin(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(KEY_SECURE_LOCK_PIN);
    } catch {}
  }

  async isBiometricLoginEnabled(): Promise<boolean> {
    try {
      const val = await AsyncStorage.getItem(KEY_PREF_BIO_LOGIN);
      // Enabled by default if device supports it
      return val === null ? true : val === 'true';
    } catch {
      return true;
    }
  }

  async setBiometricLoginEnabled(enabled: boolean): Promise<void> {
    try {
      await AsyncStorage.setItem(KEY_PREF_BIO_LOGIN, enabled ? 'true' : 'false');
    } catch {}
  }
}

export const biometricService = new BiometricService();
