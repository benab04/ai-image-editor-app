/**
 * Web-specific implementation of image utilities
 * This file is used on web to avoid bundling expo-file-system
 */

import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

/**
 * Convert any image URI (local file, http/https URL, or data URI) to base64
 * Web-only implementation - uses fetch and FileReader instead of expo-file-system
 */
export async function convertImageToBase64(uri: string): Promise<string> {
  try {
    console.log('🔄 Converting image to base64 (web), URI type:', uri.substring(0, 50));

    // If already a data URI, extract the base64 part
    if (uri.startsWith('data:')) {
      const parts = uri.split(',');
      if (parts.length > 1) {
        console.log('✅ Data URI detected, extracting base64');
        return parts[1];
      }
    }

    // If it's a remote URL (http/https), download using fetch
    if (uri.startsWith('http://') || uri.startsWith('https://')) {
      console.log('🌐 Remote URL detected, downloading...');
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
              // Extract base64 part from data URL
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

    // For blob URIs
    if (uri.startsWith('blob:')) {
      console.log('🌐 Blob URI detected on web, converting to base64...');
      try {
        const response = await fetch(uri);
        if (!response.ok) {
          throw new Error(`Failed to fetch blob: HTTP ${response.status}`);
        }
        const blob = await response.blob();

        // Convert blob to base64 using FileReader
        const base64String = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result;
            if (typeof result === 'string') {
              // Extract base64 part from data URL
              const base64 = result.split(',')[1];
              resolve(base64);
            } else {
              reject(new Error('FileReader did not return a string'));
            }
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });

        console.log('✅ Blob URI converted to base64 (web)');
        return base64String;
      } catch (blobError) {
        console.error('❌ Error converting blob URI to base64 (web):', blobError);
        throw new Error(`Failed to convert blob URI: ${blobError instanceof Error ? blobError.message : 'Unknown error'}`);
      }
    }

    // file:// URIs are not accessible on web
    if (uri.startsWith('file://')) {
      throw new Error('file:// URIs are not accessible on web. Please use a data URI, blob URI, or remote URL.');
    }

    // Unknown URI format
    throw new Error(`Unsupported URI format on web: ${uri.substring(0, 50)}. Supported formats: data:, blob:, http://, https://`);
  } catch (error) {
    console.error('❌ Error converting image to base64 (web):', error);
    throw new Error(`Failed to convert image: ${error instanceof Error ? error.message : 'Unknown error'}`);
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
    const whitePixelBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/////wYAAAD/Av4Cl7wAAAAASUVORK5CYII=';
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

// Stub implementations for functions that use expo-file-system (not available on web)
export async function downloadRemoteImage(uri: string): Promise<string> {
  if (!uri.startsWith('http://') && !uri.startsWith('https://')) {
    return uri;
  }
  // On web, just return the URI as-is (no caching needed)
  return uri;
}

export async function saveImageLocally(
  sourceUri: string,
  fileNameBase?: string
): Promise<string | null> {
  console.warn('⚠️ saveImageLocally is not supported on web');
  return null;
}

export async function getLocalImageUris(): Promise<string[]> {
  console.warn('⚠️ getLocalImageUris is not supported on web');
  return [];
}

export async function deleteLocalImage(uri: string | null): Promise<boolean> {
  console.warn('⚠️ deleteLocalImage is not supported on web');
  return false;
}

export async function updateLocalImage(
  existingUri: string | null,
  newSourceUri: string
): Promise<string | null> {
  console.warn('⚠️ updateLocalImage is not supported on web');
  return null;
}





