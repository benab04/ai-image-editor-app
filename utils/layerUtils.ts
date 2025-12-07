/**
 * Layer Utilities
 * Helper functions for layer transformations and conversions
 */

import { SegmentedLayer } from '../services/LayerSegmentationService';

export interface Layer {
  id: string;
  uri: string;
  maskUri?: string;
  name: string;
  visible: boolean;
  opacity: number;
}

/**
 * Convert API segmented layers to app Layer format
 * @param segmentedLayers - Array of segmented layers from API
 * @param startIndex - Starting index for layer naming
 * @returns Array of Layer objects
 */
export function convertSegmentedLayersToLayers(
  segmentedLayers: SegmentedLayer[],
  startIndex: number = 1
): Layer[] {
  return segmentedLayers
    .map((segLayer, index) => {
      // Validate that layer_image exists
      if (!segLayer.layer_image) {
        console.error(`❌ Layer ${index} missing layer_image:`, segLayer);
        return null;
      }

      // Extract base64 string - handle both raw base64 and data URIs
      let layerImageBase64 = segLayer.layer_image;
      if (layerImageBase64.startsWith('data:')) {
        // Already a data URI, extract base64 part
        layerImageBase64 = extractBase64FromDataUri(layerImageBase64);
      }

      // Extract mask base64 if available
      let maskImageBase64: string | undefined = undefined;
      if (segLayer.mask_image) {
        maskImageBase64 = segLayer.mask_image;
        if (maskImageBase64.startsWith('data:')) {
          maskImageBase64 = extractBase64FromDataUri(maskImageBase64);
        }
      }

      // Create proper data URIs
      const layerUri = base64ToDataUri(layerImageBase64, 'image/png');
      const maskUri = maskImageBase64 ? base64ToDataUri(maskImageBase64, 'image/png') : undefined;

      return {
        id: `layer-${Date.now()}-${index}`,
        uri: layerUri,
        maskUri: maskUri,
        name: `Layer ${startIndex + index}`,
        visible: true,
        opacity: 100,
      };
    })
    .filter((layer): layer is Layer => layer !== null); // Remove null entries
}

/**
 * Extract base64 from data URI
 * @param dataUri - Data URI string
 * @returns Base64 string without prefix
 */
export function extractBase64FromDataUri(dataUri: string): string {
  if (dataUri.startsWith('data:')) {
    return dataUri.split(',')[1];
  }
  return dataUri;
}

/**
 * Convert base64 to data URI
 * @param base64 - Base64 encoded image
 * @param mimeType - MIME type (default: image/png)
 * @returns Data URI
 */
export function base64ToDataUri(base64: string, mimeType: string = 'image/png'): string {
  // Remove data URI prefix if present
  const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, '');
  return `data:${mimeType};base64,${cleanBase64}`;
}

/**
 * Find layer by ID
 * @param layers - Array of layers
 * @param layerId - Layer ID to find
 * @returns Layer or undefined
 */
export function findLayerById(layers: Layer[], layerId: string): Layer | undefined {
  return layers.find((layer) => layer.id === layerId);
}

/**
 * Validate that a layer has required mask data
 * @param layer - Layer to validate
 * @returns boolean
 */
export function layerHasMask(layer: Layer): boolean {
  return Boolean(layer.maskUri);
}

/**
 * Get visible layers only
 * @param layers - Array of layers
 * @returns Array of visible layers
 */
export function getVisibleLayers(layers: Layer[]): Layer[] {
  return layers.filter((layer) => layer.visible);
}

/**
 * Convert image URI to base64
 * @param uri - Image URI (file:// or data:)
 * @returns Promise<string> Base64 encoded image
 */
export async function convertImageUriToBase64(uri: string): Promise<string> {
  try {
    // If already base64 data URI, extract it
    if (uri.startsWith('data:')) {
      return extractBase64FromDataUri(uri);
    }

    // For file URIs, fetch and convert
    const response = await fetch(uri);
    const blob = await response.blob();
    
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error('Error converting image URI to base64:', error);
    throw error;
  }
}
