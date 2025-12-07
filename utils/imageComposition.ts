import { Platform, Image } from 'react-native';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

/**
 * Composite multiple layers on a black canvas
 * @param layerUris - Array of layer image URIs to composite
 * @param width - Canvas width (from original image)
 * @param height - Canvas height (from original image)
 * @returns Data URI of the composite image
 */
export async function compositeLayersOnBlackCanvas(
  layerUris: string[],
  width: number,
  height: number
): Promise<string> {
  if (Platform.OS === 'web') {
    return compositeLayersOnBlackCanvasWeb(layerUris, width, height);
  } else {
    return compositeLayersOnBlackCanvasNative(layerUris, width, height);
  }
}

/**
 * Web implementation: Use HTML5 Canvas to composite layers on black canvas
 */
async function compositeLayersOnBlackCanvasWeb(
  layerUris: string[],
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

    // Fill with black
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);

    // Load and draw each layer
    let loadedCount = 0;
    const images: HTMLImageElement[] = [];

    if (layerUris.length === 0) {
      resolve(canvas.toDataURL('image/png'));
      return;
    }

    layerUris.forEach((uri, index) => {
      // Use browser's native Image constructor, not React Native's
      const img = typeof window !== 'undefined' && window.Image 
        ? new window.Image() 
        : document.createElement('img');
      img.crossOrigin = 'anonymous';
      
      img.onload = () => {
        // Draw layer on top of black canvas
        ctx.drawImage(img, 0, 0, width, height);
        loadedCount++;
        
        if (loadedCount === layerUris.length) {
          // All layers loaded, return the composite
          resolve(canvas.toDataURL('image/png'));
        }
      };
      
      img.onerror = (error) => {
        console.error(`Failed to load layer ${index}:`, error);
        loadedCount++;
        // Continue even if one layer fails
        if (loadedCount === layerUris.length) {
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
            console.error(`Failed to load layer ${index}:`, e);
            loadedCount++;
            if (loadedCount === layerUris.length) {
              resolve(canvas.toDataURL('image/png'));
            }
          });
      }
      
      images.push(img);
    });
  });
}

/**
 * Native implementation: Use HTML5 Canvas via WebView or similar
 * For React Native, we'll use the same web canvas approach if available,
 * otherwise fall back to sending layers separately
 */
async function compositeLayersOnBlackCanvasNative(
  layerUris: string[],
  width: number,
  height: number
): Promise<string> {
  // On native platforms, we can use the same web canvas approach
  // if we're running in a WebView context, or use react-native-view-shot
  // For now, use web implementation as fallback
  try {
    return await compositeLayersOnBlackCanvasWeb(layerUris, width, height);
  } catch (error) {
    console.error('Failed to composite layers on native:', error);
    // Fallback: return black canvas
    // Load black image from assets
    const blackImageUri = require('../components/assets/images/blackimg.jpeg');
    
    // Resize black image to match dimensions
    const resizedBlack = await manipulateAsync(
      Image.resolveAssetSource(blackImageUri).uri,
      [{ resize: { width, height } }],
      { format: SaveFormat.PNG, base64: true }
    );

    if (!resizedBlack.base64) {
      throw new Error('Failed to get base64 from black image');
    }
    
    return `data:image/png;base64,${resizedBlack.base64}`;
  }
}

