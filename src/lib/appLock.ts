import * as LocalAuthentication from 'expo-local-authentication';

/** reason: 'biometric' = sensor present but nothing enrolled, 'pin' = no screen lock at all. */
export async function lockAvailability(): Promise<{ ok: boolean; reason?: 'biometric' | 'pin' }> {
  const hardware = await LocalAuthentication.hasHardwareAsync();
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  if (level === LocalAuthentication.SecurityLevel.NONE) return { ok: false, reason: hardware ? 'biometric' : 'pin' };
  return { ok: true };
}

/** Biometrics with device PIN/pattern fallback. */
export async function authenticate(prompt: string): Promise<boolean> {
  try {
    const res = await LocalAuthentication.authenticateAsync({ promptMessage: prompt, disableDeviceFallback: false });
    return res.success;
  } catch {
    return false;
  }
}
