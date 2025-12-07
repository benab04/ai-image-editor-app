import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { Image, Platform } from 'react-native';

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

    // Load and draw each layer SEQUENTIALLY to ensure correct stacking order
    // Order: black background (already drawn) -> Layer 0 -> Layer 1 -> ... -> Layer N
    if (layerUris.length === 0) {
      resolve(canvas.toDataURL('image/png'));
      return;
    }

    // Draw layers sequentially, one after another, to ensure correct stacking order
    let currentIndex = 0;

    const drawNextLayer = async () => {
      if (currentIndex >= layerUris.length) {
        // All layers drawn, return the composite
        resolve(canvas.toDataURL('image/png'));
        return;
      }

      const uri = layerUris[currentIndex];
      const index = currentIndex;

      try {
        // Use browser's native Image constructor, not React Native's
        const img = typeof window !== 'undefined' && window.Image
          ? new window.Image()
          : document.createElement('img');
        img.crossOrigin = 'anonymous';

        img.onload = () => {
          // Draw layer on top of previous layers (including black background)
          ctx.drawImage(img, 0, 0, width, height);
          console.log(`✅ Drawn layer ${index} of ${layerUris.length}`);
          currentIndex++;
          // Draw next layer
          drawNextLayer();
        };

        img.onerror = (error) => {
          console.error(`Failed to load layer ${index}:`, error);
          // Skip this layer and continue with next
          currentIndex++;
          drawNextLayer();
        };

        // Handle different URI types
        if (uri.startsWith('data:') || uri.startsWith('blob:') || uri.startsWith('http')) {
          img.src = uri;
        } else {
          // For file:// URIs, convert to blob
          try {
            const response = await fetch(uri);
            const blob = await response.blob();
            img.src = URL.createObjectURL(blob);
          } catch (e) {
            console.error(`Failed to load layer ${index}:`, e);
            // Skip this layer and continue with next
            currentIndex++;
            drawNextLayer();
          }
        }
      } catch (error) {
        console.error(`Error processing layer ${index}:`, error);
        // Skip this layer and continue with next
        currentIndex++;
        drawNextLayer();
      }
    };

    // Start drawing layers sequentially
    drawNextLayer();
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

