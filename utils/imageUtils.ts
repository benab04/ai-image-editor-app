import { readAsStringAsync, writeAsStringAsync, cacheDirectory, downloadAsync, deleteAsync } from 'expo-file-system/legacy';

/**
 * Convert any image URI (local file, http/https URL, or data URI) to base64
 * This handles images from Adobe Stock, local files, and data URIs
 */
export async function convertImageToBase64(uri: string): Promise<string> {
  try {
    console.log('🔄 Converting image to base64, URI type:', uri.substring(0, 50));

    // If already a data URI, extract the base64 part
    if (uri.startsWith('data:')) {
      const parts = uri.split(',');
      if (parts.length > 1) {
        console.log('✅ Data URI detected, extracting base64');
        return parts[1];
      }
    }

    // If it's a remote URL (http/https), download it first
    if (uri.startsWith('http://') || uri.startsWith('https://')) {
      console.log('🌐 Remote URL detected, downloading...');
      
      try {
        // Create a temporary file path
        const tempFilePath = `${cacheDirectory}temp_${Date.now()}.jpg`;
        
        // Download the file using legacy API
        const downloadResult = await downloadAsync(uri, tempFilePath);
        
        if (downloadResult.status !== 200) {
          throw new Error(`Failed to download image: HTTP ${downloadResult.status}`);
        }
        
        console.log('✅ Image downloaded to:', tempFilePath);
        
        // Read the downloaded file as base64
        const base64String = await readAsStringAsync(downloadResult.uri, {
          encoding: 'base64'
        });
        
        // Clean up the temporary file
        try {
          await deleteAsync(tempFilePath, { idempotent: true });
        } catch (cleanupError) {
          console.warn('⚠️ Failed to cleanup temp file:', cleanupError);
        }
        
        console.log('✅ Remote image converted to base64');
        return base64String;
      } catch (downloadError) {
        console.error('❌ Error downloading remote image:', downloadError);
        throw new Error(`Failed to download image: ${downloadError instanceof Error ? downloadError.message : 'Unknown error'}`);
      }
    }

    // For local file URIs (file://)
    console.log('📁 Local file detected, reading...');
    const base64String = await readAsStringAsync(uri, {
      encoding: 'base64'
    });
    
    console.log('✅ Local image converted to base64');
    return base64String;
  } catch (error) {
    console.error('❌ Error converting image to base64:', error);
    throw new Error(`Failed to convert image: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Download a remote image to local cache and return the local URI
 * Useful for images that need to be used multiple times
 */
export async function downloadRemoteImage(uri: string): Promise<string> {
  if (!uri.startsWith('http://') && !uri.startsWith('https://')) {
    // Already local or data URI
    return uri;
  }

  try {
    console.log('📥 Downloading remote image to cache...');
    const localPath = `${cacheDirectory}downloaded_${Date.now()}.jpg`;
    const downloadResult = await downloadAsync(uri, localPath);
    
    if (downloadResult.status !== 200) {
      throw new Error(`Download failed: HTTP ${downloadResult.status}`);
    }
    
    console.log('✅ Image cached locally at:', localPath);
    return downloadResult.uri;
  } catch (error) {
    console.error('❌ Error downloading remote image:', error);
    throw error;
  }
}

