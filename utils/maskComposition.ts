/**
 * Utility functions for combining mask images
 */

import { Platform, Image } from 'react-native';

/**
 * Combine multiple mask images into a single mask
 * Uses canvas to composite masks together
 * @param maskUris - Array of mask image URIs to combine
 * @param width - Canvas width (from original image)
 * @param height - Canvas height (from original image)
 * @returns Data URI of the combined mask
 */
export async function combineMasks(
  maskUris: string[],
  width: number,
  height: number
): Promise<string> {
  if (Platform.OS === 'web') {
    return combineMasksWeb(maskUris, width, height);
  } else {
    return combineMasksNative(maskUris, width, height);
  }
}

/**
 * Web implementation: Use HTML5 Canvas to combine masks
 */
async function combineMasksWeb(
  maskUris: string[],
  width: number,
  height: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      reject(new Error('Failed to get canvas context'));
      return;
    }

    // Start with transparent background
    ctx.clearRect(0, 0, width, height);

    // Load and draw each mask
    let loadedCount = 0;

    if (maskUris.length === 0) {
      resolve(canvas.toDataURL('image/png'));
      return;
    }

    maskUris.forEach((uri, index) => {
      const img = typeof window !== 'undefined' && window.Image 
        ? new window.Image() 
        : document.createElement('img');
      img.crossOrigin = 'anonymous';

      img.onload = () => {
        // Use 'source-over' composite mode to combine masks
        // Each mask is drawn on top of the previous ones
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(img, 0, 0, width, height);
        loadedCount++;

        if (loadedCount === maskUris.length) {
          // All masks loaded, return the combined mask
          resolve(canvas.toDataURL('image/png'));
        }
      };

      img.onerror = (error) => {
        console.error(`Failed to load mask ${index}:`, error);
        loadedCount++;
        // Continue even if one mask fails
        if (loadedCount === maskUris.length) {
          resolve(canvas.toDataURL('image/png'));
        }
      };

      // Handle different URI types
      if (uri.startsWith('data:') || uri.startsWith('blob:') || uri.startsWith('http')) {
        img.src = uri;
      } else {
        // For file:// URIs, convert to blob
        fetch(uri)
          .then(r => r.blob())
          .then(b => {
            img.src = URL.createObjectURL(b);
          })
          .catch(e => {
            console.error(`Failed to load mask ${index}:`, e);
            loadedCount++;
            if (loadedCount === maskUris.length) {
              resolve(canvas.toDataURL('image/png'));
            }
          });
      }
    });
  });
}

/**
 * Native implementation: Use HTML5 Canvas via WebView or similar
 */
async function combineMasksNative(
  maskUris: string[],
  width: number,
  height: number
): Promise<string> {
  // On native platforms, use the same web canvas approach
  // if we're running in a WebView context
  try {
    return await combineMasksWeb(maskUris, width, height);
  } catch (error) {
    console.error('Failed to combine masks on native:', error);
    // Fallback: return first mask if available
    if (maskUris.length > 0) {
      return maskUris[0];
    }
    throw new Error('No masks to combine');
  }
}

