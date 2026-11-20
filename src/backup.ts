/**
 * Backup and restore. Everything in Calm Call lives on this phone, so a backup is a
 * single .json file you save to Files / iCloud Drive (or send to yourself) and can
 * restore later, on this phone or a new one.
 */
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { AppData, Backup, makeBackup, parseBackup, todayKey } from './storage';

/** Writes the backup file and opens the share sheet ("Save to Files", AirDrop, email…). */
export async function exportBackup(data: AppData): Promise<void> {
  const file = new File(Paths.cache, `calm-call-backup-${todayKey()}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(makeBackup(data));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing isn\'t available on this phone.');
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'Save your Calm Call backup',
  });
}

/** Lets you pick a backup file. Returns null if you cancel; throws if the file isn't a backup. */
export async function pickBackup(): Promise<Backup | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'public.json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  const text = await new File(res.assets[0].uri).text();
  const backup = parseBackup(text);
  if (!backup) throw new Error("That file isn't a Calm Call backup.");
  return backup;
}
