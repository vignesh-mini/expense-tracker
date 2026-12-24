/** Device-local storage for the emergency fund target (lesson 50). */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_TARGET, EMERGENCY_TARGETS, type EmergencyTarget } from './emergencyFund';

const KEY = 'emergency.target';

export async function loadEmergencyTarget(): Promise<EmergencyTarget> {
  try {
    const saved = Number(await AsyncStorage.getItem(KEY));
    return (EMERGENCY_TARGETS as readonly number[]).includes(saved) ? (saved as EmergencyTarget) : DEFAULT_TARGET;
  } catch {
    return DEFAULT_TARGET; // unreadable storage only means the default target
  }
}

export async function saveEmergencyTarget(target: EmergencyTarget): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, String(target));
  } catch {
    // best effort: the next launch shows the default
  }
}
