import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

/**
 * Convert any image URI (local file, http/https URL, or data URI) to base64
 * This handles images from Adobe Stock, local files, and data URIs
 * On web, uses fetch instead of expo-file-system
 */
export async function convertImageToBase64(uri: string): Promise<string> {
  try {
    // console.log('🔄 Converting image to base64, URI type:', uri.substring(0, 50));

    // If already a data URI, extract the base64 part
    if (uri.startsWith('data:')) {
      const parts = uri.split(',');
      if (parts.length > 1) {
        console.log('✅ Data URI detected, extracting base64');
        return parts[1];
      }
    }

    // If it's a remote URL (http/https), handle differently for web vs native
    if (uri.startsWith('http://') || uri.startsWith('https://')) {
      console.log('🌐 Remote URL detected, downloading...');

      // On web, use fetch directly without file system
      if (Platform.OS === 'web') {
        try {
          const response = await fetch(uri);
          if (!response.ok) {
            throw new Error(`Failed to download image: HTTP ${response.status}`);
          }

          const blob = await response.blob();
          
          // Convert blob to base64 using FileReader
          const base64String = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = reader.result;
              if (typeof result === 'string') {
                // Extract base64 part from data URL (remove "data:image/...;base64," prefix)
                const base64 = result.split(',')[1];
                resolve(base64);
              } else {
                reject(new Error('FileReader did not return a string'));
              }
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });

          console.log('✅ Remote image converted to base64 (web)');
          return base64String;
        } catch (downloadError) {
          console.error('❌ Error downloading remote image (web):', downloadError);
          throw new Error(`Failed to download image: ${downloadError instanceof Error ? downloadError.message : 'Unknown error'}`);
        }
      }

      // On native, use expo-file-system (imported conditionally)
      try {
        const FileSystem = require('expo-file-system');
        const { cacheDirectory } = FileSystem;
        const { downloadAsync, readAsStringAsync, deleteAsync } = FileSystem;

        // Create a temporary file path
        const tempFilePath = `${cacheDirectory}temp_${Date.now()}.jpg`;

        // Download the file
        const downloadResult = await downloadAsync(uri, tempFilePath);

        if (downloadResult.status !== 200) {
          throw new Error(`Failed to download image: HTTP ${downloadResult.status}`);
        }

        console.log('✅ Image downloaded to:', tempFilePath);

        // Read the downloaded file as base64
        const base64String = await readAsStringAsync(downloadResult.uri, {
          encoding: FileSystem.EncodingType.Base64
        });

        // Clean up the temporary file
        try {
          await deleteAsync(tempFilePath, { idempotent: true });
        } catch (cleanupError) {
          console.warn('⚠️ Failed to cleanup temp file:', cleanupError);
        }

        console.log('✅ Remote image converted to base64 (native)');
        return base64String;
      } catch (downloadError) {
        console.error('❌ Error downloading remote image (native):', downloadError);
        throw new Error(`Failed to download image: ${downloadError instanceof Error ? downloadError.message : 'Unknown error'}`);
      }
    }

    // For local file URIs (file://)
    // On web, file:// URIs are not accessible - return error
    if (Platform.OS === 'web') {
      if (uri.startsWith('file://')) {
        throw new Error('file:// URIs are not accessible on web. Please use a data URI or remote URL.');
      }
      // On web, if it's not a data URI or remote URL, try to fetch it
      // This handles cases where the URI might be a blob or other web-compatible format
      try {
        const response = await fetch(uri);
        if (!response.ok) {
          throw new Error(`Failed to fetch image: HTTP ${response.status}`);
        }
        const blob = await response.blob();
        const base64String = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result;
            if (typeof result === 'string') {
              const base64 = result.split(',')[1];
              resolve(base64);
            } else {
              reject(new Error('FileReader did not return a string'));
            }
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        console.log('✅ Local image converted to base64 (web)');
        return base64String;
      } catch (fetchError) {
        throw new Error(`Failed to convert image on web: ${fetchError instanceof Error ? fetchError.message : 'Unknown error'}`);
      }
    }

    // On native, read from file system
    try {
      const FileSystem = require('expo-file-system');
      const { readAsStringAsync } = FileSystem;
      
      // console.log('📁 Local file detected, reading...');
      const base64String = await readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64
      });

      // console.log('✅ Local image converted to base64');
      return base64String;
    } catch (fileSystemError) {
      console.error('❌ Error reading from file system:', fileSystemError);
      throw new Error(`Failed to read file: ${fileSystemError instanceof Error ? fileSystemError.message : 'Unknown error'}`);
    }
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

  // On web, return the remote URL as-is (no local caching)
  if (Platform.OS === 'web') {
    return uri;
  }

  try {
    console.log('📥 Downloading remote image to cache...');
    const FileSystem = require('expo-file-system');
    const { cacheDirectory, downloadAsync } = FileSystem;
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

/**
 * Save an image locally into the app's document directory.
 * Accepts remote URLs, data URIs, and local file/cache URIs.
 * Optionally takes a base name that will be used in the file name.
 * Returns the final file URI or null if it cannot be saved.
 */
export async function saveImageLocally(
  sourceUri: string,
  fileNameBase?: string
): Promise<string | null> {
  try {
    // On web, return the URI as-is (no local file system)
    if (Platform.OS === 'web') {
      return sourceUri;
    }

    const FileSystem = require('expo-file-system');
    const { documentDirectory, writeAsStringAsync, copyAsync, EncodingType } = FileSystem;

    if (!documentDirectory) {
      console.warn('⚠️ No documentDirectory available');
      return null;
    }

    let workingUri = sourceUri;

    // Sanitize base name for use in filename (fallback to "image")
    const safeBase =
      fileNameBase && fileNameBase.trim().length > 0
        ? fileNameBase
          .trim()
          .toLowerCase()
          .replace(/\s+/g, '_')
          .replace(/[^a-z0-9_\-]/g, '')
        : 'image';

    // If it's a remote URL, download it first
    if (workingUri.startsWith('http://') || workingUri.startsWith('https://')) {
      workingUri = await downloadRemoteImage(workingUri);
    }

    // If it's a data URI, write the base64 directly
    if (workingUri.startsWith('data:')) {
      const parts = workingUri.split(',');
      if (parts.length < 2) {
        console.warn('⚠️ Invalid data URI passed to saveImageLocally');
        return null;
      }

      const base64Data = parts[1];
      const fileName = `${safeBase}.png`;
      const filePath = `${documentDirectory}${fileName}`;

      await writeAsStringAsync(filePath, base64Data, {
        encoding: EncodingType.Base64,
      });

      console.log('💾 Saved data URI image to:', filePath);
      return filePath;
    }

    // For local file/cache URIs, copy the file into documentDirectory
    const extMatch = workingUri.match(/\.(\w+)(\?|$)/);
    const extension = extMatch ? extMatch[0].replace('?', '') : '.jpg';
    const fileName = `${safeBase}${extension}`;
    const destination = `${documentDirectory}${fileName}`;

    await copyAsync({ from: workingUri, to: destination });
    console.log('💾 Saved local image to:', destination);
    return destination;
  } catch (error) {
    console.error('❌ Error saving image locally:', error);
    return null;
  }
}

/**
 * Generate a blank white canvas image with the specified dimensions
 * Returns a data URI of the blank canvas PNG optimized for instant rendering
 */
export async function generateBlankCanvas(dimensions: string): Promise<string> {
  try {
    console.log('🎨 Generating blank canvas with dimensions:', dimensions);

    // Parse dimensions (e.g., "1080 x 1080" or "1920 x 1080")
    const [widthStr, heightStr] = dimensions.split('x').map(s => s.trim());
    const width = parseInt(widthStr);
    const height = parseInt(heightStr);

    if (isNaN(width) || isNaN(height)) {
      throw new Error(`Invalid dimensions: ${dimensions}`);
    }

    // For smaller dimensions (common screen sizes), create optimal white canvas
    // Use a solid white 1x1 pixel and scale it - this ensures instant rendering
    const whitePixelBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
    const whitePixelUri = `data:image/png;base64,${whitePixelBase64}`;

    console.log('📄 Creating optimized white canvas');

    // Use compress: 0 for instant generation, format PNG for quality
    const result = await manipulateAsync(
      whitePixelUri,
      [{ resize: { width, height } }],
      { format: SaveFormat.PNG, compress: 0, base64: true }
    );

    // Return as data URI - always use base64 for immediate availability
    const dataUri = result.base64
      ? `data:image/png;base64,${result.base64}`
      : result.uri;

    console.log('✅ Blank white canvas generated instantly:', width, 'x', height);
    return dataUri;
  } catch (error) {
    console.error('❌ Error generating blank canvas:', error);
    throw new Error(`Failed to generate blank canvas: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

// to  get locally stored images locally using expo-service
export async function getLocalImageUris(): Promise<string[]> {
  try {
    // On web, return empty array (no local file system)
    if (Platform.OS === 'web') {
      return [];
    }

    const FileSystem = require('expo-file-system');
    const { documentDirectory, readDirectoryAsync } = FileSystem;

    if (!documentDirectory) {
      console.warn("⚠️ No documentDirectory available");
      return [];
    }

    const files = await readDirectoryAsync(documentDirectory);

    const imageFiles = files.filter(name =>
      /\.(png|jpe?g|webp|gif)$/i.test(name)
    );

    const uris = imageFiles.map(name => documentDirectory + name);

    console.log("🖼️ Local images:", uris);
    return uris;
  } catch (error) {
    console.error("❌ Error listing local image files:", error);
    return [];
  }
}


export async function deleteLocalImage(uri: string | null): Promise<boolean> {
  try {
    // On web, return false (no local file system)
    if (Platform.OS === 'web') {
      return false;
    }

    const FileSystem = require('expo-file-system');
    const { documentDirectory, deleteAsync } = FileSystem;

    // Guard documentDirectory first
    const rootDir = documentDirectory; // string | null

    if (!rootDir) {
      console.warn("⚠️ No documentDirectory available");
      return false;
    }

    // Now rootDir is treated as string
    if (typeof uri !== "string" || !uri.startsWith(rootDir)) {
      console.warn("⚠️ Invalid or non-local file URI:", uri);
      return false;
    }

    // Delete the file — idempotent avoids crashes if already removed
    await deleteAsync(uri, { idempotent: true });

    console.log("🗑️ Deleted image:", uri);
    return true;
  } catch (error) {
    console.error("❌ Error deleting local image:", error);
    return false;
  }
}


export async function updateLocalImage(
  existingUri: string | null,
  newSourceUri: string
): Promise<string | null> {
  try {
    // On web, return the new source URI (no local file system)
    if (Platform.OS === 'web') {
      return newSourceUri;
    }

    const FileSystem = require('expo-file-system');
    const { documentDirectory, writeAsStringAsync, copyAsync, EncodingType } = FileSystem;

    const rootDir = documentDirectory; // string | null
    if (!rootDir) {
      console.warn('⚠️ No documentDirectory available');
      return null;
    }

    if (typeof existingUri !== 'string' || !existingUri.startsWith(rootDir)) {
      console.warn('⚠️ Invalid or non-local existing file URI:', existingUri);
      return null;
    }

    let workingUri = newSourceUri;

    // If new source is a remote URL, download first
    if (workingUri.startsWith('http://') || workingUri.startsWith('https://')) {
      workingUri = await downloadRemoteImage(workingUri);
    }

    // If new source is a data URI, overwrite file with base64 contents
    if (workingUri.startsWith('data:')) {
      const parts = workingUri.split(',');
      if (parts.length < 2) {
        console.warn('⚠️ Invalid data URI passed to updateLocalImage');
        return null;
      }

      const base64Data = parts[1];

      await writeAsStringAsync(existingUri, base64Data, {
        encoding: EncodingType.Base64,
      });

      console.log('✏️ Updated local image (data URI) at:', existingUri);
      return existingUri;
    }

    // Otherwise, treat as local file/cache URI: copy over the old file
    await copyAsync({ from: workingUri, to: existingUri });
    console.log('✏️ Updated local image (file copy) at:', existingUri);
    return existingUri;
  } catch (error) {
    console.error('❌ Error updating local image:', error);
    return null;
  }
}

