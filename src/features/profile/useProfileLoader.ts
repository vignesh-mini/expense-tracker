import { useLiveData } from '@/app/useLiveData';
import { subscribeProfilePhoto } from './profileService';
import { profileLive } from './profileSlice';

/**
 * Keeps the profile photo live (lessons 23 and 27); mounted in AppTabs.
 * Scope 'user': the photo is yours whichever household ledger you are viewing.
 */
export function useProfileLoader(): void {
  useLiveData(subscribeProfilePhoto, profileLive, 'user');
}
