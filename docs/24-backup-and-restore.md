# 24 · Backup and restore: one file, any phone

Files covered: `src/features/backup/` (`backup.ts` + test, `backupService.ts`, `backupFiles.ts`, `selectors.ts`, `screens/BackupScreen.tsx`), `ShareFileOptions` in `reports/exportService.ts`, the `Backup` route and Settings row

## What this lesson adds

Settings → **Backup & restore**:

- **Share backup file**: everything in the account (transactions, accounts, rules, loans, goals, custom categories, budget) as one pretty-printed JSON file through the share sheet. Drive, email, Files.
- **Choose a backup file** → a preview of exactly what would happen, per list: "120 new · 36 replaced" → **Restore**. Nothing is deleted. The lists update by themselves afterwards, because lesson 23 made them live.

## Three files, three concerns

| File | Imports | Job |
| --- | --- | --- |
| `backup.ts` | types only | the file format, parsing without trust, the restore plan |
| `backupFiles.ts` | expo-document-picker, expo-file-system | let the user pick a file and read its text |
| `backupService.ts` | firebase/firestore | write the records back in batches |

The screen composes them: pick → parse → plan → confirm → restore. Same split as lesson 22's CSV, and for the same reason: the part with rules (`backup.ts`) is the part with tests.

## Ids are the whole trick

A backup keeps every record's `id`, and a restore writes each record with `setDoc` **by that id**:

```ts
batch.set(doc(db, 'users', uid, 'expenses', id), { ...fields, updatedAt: now });
```

That one decision gives three properties for free. Restoring the same file twice changes nothing the second time (idempotent). A record that already exists is overwritten, not duplicated (merge). And the preview can say "new" or "replaced" before touching anything, by checking the id against what the live slices already hold (`planRestore`). The budget and the categories document have fixed ids (`settings/budget`, `settings/categories`), so they are always "replaced".

Want an exact copy instead of a merge? Wipe first in Data tools (lesson 20), then restore. Two simple tools beat one with a mode switch.

## Parsing without trust

A backup is a file from outside the app, so `parseBackup` treats it like the notes importer treats pasted text (lesson 14): tolerate and report, never throw.

- Not JSON, not ours (`app` marker), or from a **newer** app version: refused with a sentence the user can act on.
- A missing list or an unreadable budget: refused.
- An individual record that fails its check (a transaction without an amount or a date, an account without a name): **dropped and counted**, so one odd row never blocks the other thousand. The screen shows "2 of 3 transactions could not be read and will be skipped."

Version is compared with `>`: an older file is fine (every field has a default in the services' converters), a newer file is not (it may hold fields this app would silently drop).

## Reading the picked file

`expo-document-picker` copies the chosen file into the cache directory by default (`copyToCacheDirectory: true`), which is what lets `expo-file-system` read it right away. Both are included in Expo Go. Checked against the SDK 58 docs, as always.

## Try it

1. Settings → Backup & restore → Share backup file → save to Drive. Open the file in a text editor: it is readable.
2. Delete one transaction in the app. Choose the backup file: the preview says "1 new · N replaced". Restore: it is back, and the list updated without a refresh.
3. Restore the same file again: "0 new". Nothing changed.
4. Edit the file in a text editor, break one record (delete its `amount`), restore: the warning names it, the rest goes through.

## Exercises

- **Automatic backups**: on every app start, write the backup JSON to the cache directory with a date in the name and keep the last seven. The pieces exist: `buildBackup`, `serializeBackup`, the `File` API.
- A **"replace everything"** restore: delete the ids the account has that the file does not, in the same batch. Show the count in the preview in red.
- Encrypt the file with a passphrase before sharing (`expo-crypto` for the key derivation) and ask for it on restore.

## Later: removed categories travel with the backup

`BackupData.hiddenCategories` carries the ids removed from the pickers (Manage categories). It arrived after version 1 files were in people's hands, so it is not a version bump: `parseBackup` reads a missing list as `[]`, and the restore ADDS the file's ids with `arrayUnion` in the same merge-set as the custom categories, keeping "restore merges, never deletes".
