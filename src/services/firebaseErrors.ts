import { FirebaseError } from 'firebase/app';
import { currentStrings } from '@/i18n/locale';

/**
 * Firebase throws errors with machine codes like "auth/wrong-password".
 * Users should never see those. This is the ONE place we translate codes into
 * human sentences; every thunk funnels its catch block through here.
 * The sentences live in the dictionary (`errors.firebase`, lesson 35) and are
 * read at call time, so an error raised in Tamil reads in Tamil.
 */

export function toErrorMessage(error: unknown): string {
  const strings = currentStrings();
  if (error instanceof FirebaseError) {
    const friendly: Record<string, string> = strings.errors.firebase;
    return friendly[error.code] ?? strings.errors.withCode(error.code);
  }
  if (error instanceof Error) return error.message;
  return strings.errors.generic;
}
