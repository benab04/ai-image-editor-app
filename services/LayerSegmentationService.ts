/**
 * LayerSegmentationService
 * Handles layer segmentation and editing operations
 */

// API Response Types

import axios from 'axios';
import toast from 'react-hot-toast';
import { appendImageToFormData, getFormDataAxiosConfig } from '../utils/formDataUtils';

const API_BASE = process.env.EXPO_PUBLIC_ADOBE_API_BASE;
const SEGMENT_API = `${API_BASE}/api/v1/segment-everything`;
const EDIT_API = `${API_BASE}/api/v1/edit`;
const COMPOSE_API = `${API_BASE}/api/v1/compose`;

export interface SegmentedLayer {
  layer_image: string; // base64
  mask_image: string;  // base64
}

export interface SegmentAPIResponse {
  layers: SegmentedLayer[];
}

export interface EditAPIRequest {
  // original_image: string; // base64
  mask_image: string;     // base64
  prompt: string;
}

export interface EditAPIResponse {
  mask_image: string;   // base64 - the edited image is returned as mask_image
  new_layers?: SegmentedLayer[];
}

export interface ComposeAPIResponse {
  image_base64: string; // base64 - the final composed image (can be from edited_image or image_base64)
}

class LayerSegmentationService {
  private segmentApiUrl: string;
  private editApiUrl: string;
  private composeApiUrl: string;

  constructor() {
    this.segmentApiUrl = SEGMENT_API;
    this.editApiUrl = EDIT_API;
    this.composeApiUrl = COMPOSE_API;

    if (!this.segmentApiUrl || !this.editApiUrl || !this.composeApiUrl) {
      console.warn('Layer Segmentation API URLs not configured in environment');
    }
  }

  /**
   * Segment an image into layers with masks
   * @param file - File URI (file://) or base64 encoded image
   * @returns Array of segmented layers with masks
   */
  async segmentImage(fileUri: string): Promise<SegmentedLayer[]> {
    try {
      console.log('🔍 Calling SEGMENT_API...');
      console.log('🔍 File URI:', fileUri);

      const formData = new FormData();

      // Use utility function that handles web (File/Blob) vs native (URI object) automatically
      await appendImageToFormData(formData, 'file', fileUri, {
        name: 'upload.jpg',
        type: 'image/jpeg',
      });

      const response = await axios.post(
        this.segmentApiUrl,
        formData,
        {
          timeout: 300000, // 5 minutes timeout
          ...getFormDataAxiosConfig(),
        }
      );

      console.log('🔍 SEGMENT_API response:', response.data);

      if (response.status !== 200) {
        throw new Error(`SEGMENT_API failed: ${response.status}`);
      }

      // FastAPI returns { layers: [...], total_layers: int }
      // Make sure you access .layers if that's your structure
      const data = response.data;

      // Extract layers array from response
      // API returns: { success: true, layers: Array(12), total_layers: 12, message: 'Segmentation complete' }
      let layers = data.layers;

      // Fallback: if layers is not found, check if data itself is an array
      if (!layers && Array.isArray(data)) {
        layers = data;
      }

      // Ensure layers is an array
      if (!Array.isArray(layers)) {
        console.error('❌ API response layers is not an array:', {
          data: data,
          layers: layers,
          dataKeys: Object.keys(data || {}),
          layersType: typeof layers
        });
        throw new Error('Invalid API response: layers is not an array');
      }

      // Log the structure of the first layer for debugging
      if (layers.length > 0) {
        const firstLayer = layers[0];
        console.log('🔍 First layer structure:', {
          type: typeof firstLayer,
          isString: typeof firstLayer === 'string',
          isObject: typeof firstLayer === 'object' && firstLayer !== null,
          sample: typeof firstLayer === 'string' ? firstLayer.substring(0, 50) : (typeof firstLayer === 'object' ? Object.keys(firstLayer) : firstLayer)
        });
      }

      // Normalize layer structure - handle different API response formats
      const normalizedLayers: SegmentedLayer[] = layers.map((layer: any, index: number) => {
        // If layer is just a base64 string (most common case based on API response)
        if (typeof layer === 'string') {
          return {
            layer_image: layer,
            mask_image: '', // No mask if it's just a string
          };
        }

        // If layer is an object, extract image data
        if (typeof layer === 'object' && layer !== null) {
          const layerImage = layer.layer_image || layer.layerImage || layer.image || layer.base64 || '';
          const maskImage = layer.mask_image || layer.maskImage || layer.mask || layer.mask_base64 || '';

          if (!layerImage) {
            console.warn(`⚠️ Layer ${index} missing image data:`, Object.keys(layer));
            return null;
          }

          return {
            layer_image: typeof layerImage === 'string' ? layerImage : '',
            mask_image: typeof maskImage === 'string' ? maskImage : '',
          };
        }

        // Invalid layer format
        console.warn(`⚠️ Layer ${index} has invalid format:`, typeof layer);
        return null;
      }).filter((layer): layer is SegmentedLayer => layer !== null); // Remove null entries

      console.log(`✅ SEGMENT_API returned ${normalizedLayers.length} valid layers`);

      return normalizedLayers;

    } catch (error: any) {
      console.error('❌ Error in segmentImage:', error);

      // Show network errors in toast
      if (error.code === 'ERR_NETWORK' ||
        error.code === 'ERR_NETWORK_CHANGED' ||
        error.message?.includes('Network Error') ||
        error.message?.includes('ERR_NETWORK_CHANGED') ||
        error.message?.includes('net::ERR_NETWORK_CHANGED') ||
        error.request) {
        toast.error('Network error. Please try again.');
      }

      throw error;
    }
  }

  /**
   * Edit a specific layer using AI prompt
   * @param maskImageUri - Image URI (file:// or data:) for the mask
   * @param prompt - User's editing prompt
   * @returns Edited image and new layer segmentation
   */
  async editLayer(
    maskImageUri: string,
    prompt: string
  ): Promise<EditAPIResponse> {
    try {
      console.log('✏️ Calling EDIT_API with prompt:', prompt);

      const formData = new FormData();

      // Append mask image as multipart/form-data
      await appendImageToFormData(formData, 'mask_image', maskImageUri, {
        name: 'mask.jpg',
        type: 'image/jpeg',
      });

      // Append prompt as string
      formData.append('prompt', prompt);

      console.log('🔍 Edit API formData prepared with mask_image and prompt');

      const response = await axios.post(
        this.editApiUrl,
        formData,
        {
          timeout: 300000, // 5 minutes timeout
          ...getFormDataAxiosConfig(),
        }
      );

      if (response.status !== 200) {
        throw new Error(`EDIT_API failed: ${response.status}`);
      }

      const responseData = response.data;
      console.log('🔍 EDIT_API response structure:', Object.keys(responseData));

      // Handle different response structures
      // API might return:
      // 1. { result: { mask_image: ... } }
      // 2. { mask_image: ... }
      // 3. { edited_image: ..., message: ..., success: ... } (actual API response)
      // 4. { result: { edited_image: ... } }
      let data: EditAPIResponse;
      if (responseData.result && responseData.result.mask_image) {
        // Response is wrapped in 'result' object with mask_image
        data = {
          mask_image: responseData.result.mask_image,
          new_layers: responseData.result.new_layers,
        };
      } else if (responseData.result && responseData.result.edited_image) {
        // Response is wrapped in 'result' object with edited_image
        data = {
          mask_image: responseData.result.edited_image,
          new_layers: responseData.result.new_layers,
        };
      } else if (responseData.mask_image) {
        // Response has mask_image directly
        data = responseData as EditAPIResponse;
      } else if (responseData.edited_image) {
        // Response has edited_image directly (actual API response structure)
        data = {
          mask_image: responseData.edited_image,
          new_layers: responseData.new_layers,
        };
      } else {
        console.error('❌ Unexpected EDIT_API response structure:', responseData);
        throw new Error('Unexpected API response structure');
      }

      console.log(`✅ EDIT_API returned edited image (mask_image)`);
      return data;
    } catch (error: any) {
      console.error('❌ Error in editLayer:', error);

      // Show network errors in toast
      if (error.code === 'ERR_NETWORK' ||
        error.code === 'ERR_NETWORK_CHANGED' ||
        error.message?.includes('Network Error') ||
        error.message?.includes('ERR_NETWORK_CHANGED') ||
        error.message?.includes('net::ERR_NETWORK_CHANGED') ||
        error.request) {
        toast.error('Network error. Please try again.');
      }

      throw error;
    }
  }

  /**
   * Convert image URI to base64
   * @param uri - Image URI (file:// or data:)
   * @returns Base64 encoded image
   */
  async convertImageToBase64(uri: string): Promise<string> {
    try {
      // If already base64, return as-is
      if (uri.startsWith('data:')) {
        return uri.split(',')[1];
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
      console.error('Error converting image to base64:', error);
      throw error;
    }
  }
  /**
   * Compose visible layers into a final image
   * @param compositeImageUri - Single composite image URI (black background + all visible layers)
   * @param sessionId - Session ID for the API call
   * @returns Final composed image as base64
   */
  async composeLayers(
    compositeImageUri: string,
    sessionId: string
  ): Promise<ComposeAPIResponse> {
    try {
      console.log('🎨 Calling COMPOSE_API with single composite image');

      const formData = new FormData();

      // Append the single composite image as multipart/form-data
      // The composite image already contains: black background + Layer 0 + all visible layers
      await appendImageToFormData(formData, 'image', compositeImageUri, {
        name: 'composite_image.jpg',
        type: 'image/jpeg',
      });

      console.log('🔍 Compose API formData prepared with single composite image');

      const response = await axios.post(
        this.composeApiUrl,
        formData,
        {
          timeout: 300000, // 5 minutes timeout
          ...getFormDataAxiosConfig({ 'X-Session-ID': sessionId }),
        }
      );

      console.log('🔍 COMPOSE_API response:', response.data);

      if (response.status !== 200) {
        throw new Error(`COMPOSE_API failed: ${response.status}`);
      }

      const responseData = response.data;
      console.log('🔍 COMPOSE_API response structure:', Object.keys(responseData));

      // Handle different response structures:
      // 1. { result: { image_base64: ... } }
      // 2. { edited_image: ... } (actual API response)
      // 3. { image_base64: ... } (fallback)
      let imageBase64: string;
      if (responseData.result && responseData.result.image_base64) {
        // Response is wrapped in 'result' object
        imageBase64 = responseData.result.image_base64;
      } else if (responseData.edited_image) {
        // API returns edited_image (actual response structure)
        imageBase64 = responseData.edited_image;
      } else if (responseData.image_base64) {
        // Response has image_base64 directly
        imageBase64 = responseData.image_base64;
      } else {
        console.error('❌ Unexpected COMPOSE_API response structure:', responseData);
        throw new Error('No image found in API response (expected edited_image or image_base64)');
      }

      const data: ComposeAPIResponse = {
        image_base64: imageBase64,
      };

      console.log(`✅ COMPOSE_API returned final composed image`);
      return data;
    } catch (error: any) {
      console.error('❌ Error in composeLayers:', error);

      // Show network errors in toast
      if (error.code === 'ERR_NETWORK' ||
        error.code === 'ERR_NETWORK_CHANGED' ||
        error.message?.includes('Network Error') ||
        error.message?.includes('ERR_NETWORK_CHANGED') ||
        error.message?.includes('net::ERR_NETWORK_CHANGED') ||
        error.request) {
        toast.error('Network error. Please try again.');
      }

      throw error;
    }
  }

  base64ToDataUri(base64: string, mimeType: string = 'image/png'): string {
    // Remove data URI prefix if present
    const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, '');
    return `data:${mimeType};base64,${cleanBase64}`;
  }
}

export default new LayerSegmentationService();
