import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import type { ImagePickerAsset } from 'expo-image-picker';
import { createContext, useContext } from 'react';
import { Platform } from 'react-native';
import { seed, type AppData } from './model';

const storageKey = 'roll-call:data:v1';

export async function loadData(): Promise<AppData> {
  const json = await AsyncStorage.getItem(storageKey);
  if (json === null) return seed;
  const data: AppData = JSON.parse(json);
  if (!Array.isArray(data?.classes) || !Array.isArray(data?.records)) {
    throw new Error('Saved attendance could not be read.');
  }
  return data;
}

export function persistData(data: AppData) {
  return AsyncStorage.setItem(storageKey, JSON.stringify(data));
}

export const DataContext = createContext<{
  data: AppData;
  commit: (change: (data: AppData) => AppData) => Promise<void>;
} | null>(null);

export function useData() {
  const context = useContext(DataContext);
  if (!context) throw new Error('Attendance data is unavailable.');
  return context;
}

const samplePhotos: Record<string, number> = {
  'sample:aanya': require('../assets/aanya.jpg'),
  'sample:kabir': require('../assets/kabir.jpg'),
  'sample:meera': require('../assets/meera.jpg'),
  'sample:vihaan': require('../assets/vihaan.jpg'),
};

export function photoSource(photo: string) {
  if (photo in samplePhotos) return samplePhotos[photo];
  return { uri: Platform.OS === 'web' ? photo : new File(Paths.document, photo).uri };
}

export async function keepPhoto(asset: ImagePickerAsset) {
  if (Platform.OS === 'web') {
    // shortcut: browser previews keep small photos in local storage, use IndexedDB for larger files.
    if (asset.file && asset.file.size > 1_000_000) {
      throw new Error('Choose a photo smaller than 1 MB in the browser preview.');
    }
    const photo = await new Promise<string>((resolve, reject) => {
      if (!asset.file) {
        resolve(asset.uri);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(asset.file);
    });
    if (!photo.startsWith('data:image/') || photo.length > 1_400_000) {
      throw new Error('Choose a photo smaller than 1 MB in the browser preview.');
    }
    return photo;
  }

  const suffix = asset.uri.match(/\.([a-z0-9]{1,6})(?:[?#]|$)/i)?.[1] ?? 'jpg';
  const filename = `student-${randomUUID()}.${suffix}`;
  new File(asset.uri).copy(new File(Paths.document, filename));
  return filename;
}

export function removePhoto(photo?: string) {
  if (Platform.OS === 'web' || !photo?.startsWith('student-')) return;
  try {
    const file = new File(Paths.document, photo);
    if (file.exists) file.delete();
  } catch {
    // The roster remains valid if an unused photo cannot be removed.
  }
}
