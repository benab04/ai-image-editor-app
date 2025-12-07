/**
 * Utility function to determine which image to use for API calls based on layer visibility rules
 * 
 * Rules:
 * 1. If only one layer is visible (rest hidden): Use that visible layer's image
 * 2. If multiple layers are visible AND layer0 is visible: Use layer0 (original image)
 * 3. If multiple layers are visible AND layer0 is hidden: Return null (show toast: "select one layer")
 * 4. If no layers are visible: Return null (show toast: "select 1 layer")
 */

interface Layer {
  id: string;
  uri: string;
  visible: boolean;
}

interface LayerImageSelectorResult {
  imageUri: string | null;
  errorMessage: string | null;
}

export function getImageForApiCall(
  layers: Layer[],
  layer0Visible: boolean,
  originalImageUri: string | null
): LayerImageSelectorResult {
  // Create Layer 0
  const layer0: Layer | null = originalImageUri ? {
    id: 'layer-0',
    uri: originalImageUri,
    visible: layer0Visible,
  } : null;

  // Combine all layers (Layer 0 + other layers)
  const allLayers = layer0 ? [layer0, ...layers] : layers;

  // Filter to only visible layers
  const visibleLayers = allLayers.filter(layer => layer.visible);

  // Rule 4: No layers visible
  if (visibleLayers.length === 0) {
    return {
      imageUri: null,
      errorMessage: 'Select 1 layer',
    };
  }

  // Rule 1: Only one layer visible
  if (visibleLayers.length === 1) {
    return {
      imageUri: visibleLayers[0].uri,
      errorMessage: null,
    };
  }

  // Rule 2: Multiple layers visible AND layer0 is visible - use layer0
  if (layer0Visible && layer0 && visibleLayers.some(l => l.id === 'layer-0')) {
    return {
      imageUri: layer0.uri,
      errorMessage: null,
    };
  }

  // Rule 3: Multiple layers visible AND layer0 is hidden
  return {
    imageUri: null,
    errorMessage: 'Select one layer',
  };
}

