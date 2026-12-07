import { Alert, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * Download a binary/text file from an authenticated API URL on Web or Mobile.
 */
export async function downloadRemoteFile(url: string, fileName: string): Promise<string> {
  if (Platform.OS === 'web') {
    const res = await fetch(url);
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Download failed (${res.status})`);
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objUrl);
    return `Downloaded ${fileName}`;
  }

  const localUri = `${FileSystem.documentDirectory}${fileName}`;
  const result = await FileSystem.downloadAsync(url, localUri);
  if (result.status !== 200) {
    throw new Error(`Download failed (${result.status})`);
  }
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(result.uri);
  } else {
    Alert.alert('File Saved', `Saved to ${result.uri}`);
  }
  return `Saved ${fileName}`;
}
