/**
 * LayerSegmentationService
 * Handles layer segmentation and editing operations
 */

// API Response Types

import axios from 'axios';
import { appendImageToFormData, getFormDataAxiosConfig } from '../utils/formDataUtils';

const API_BASE = process.env.EXPO_PUBLIC_ADOBE_API_BASE;
const SEGMENT_API = `${API_BASE}/api/v1/segment-everything`;
const EDIT_API = `${API_BASE}/api/v1/edit`;

export interface SegmentedLayer {
  layer_image: string; // base64
  mask_image: string;  // base64
}

export interface SegmentAPIResponse {
  layers: SegmentedLayer[];
}

export interface EditAPIRequest {
  original_image: string; // base64
  mask_image: string;     // base64
  prompt: string;
}

export interface EditAPIResponse {
  edited_image: string;   // base64
  new_layers: SegmentedLayer[];
}

class LayerSegmentationService {
  private segmentApiUrl: string;
  private editApiUrl: string;

  constructor() {
    this.segmentApiUrl = SEGMENT_API;
    this.editApiUrl = EDIT_API;

    if (!this.segmentApiUrl || !this.editApiUrl) {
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

      // If your backend returns { layers: [...] }, use data.layers
      const layers = data.layers || data;

      console.log(`✅ SEGMENT_API returned ${layers.length} layers`);
      return layers;

    } catch (error) {
      console.error('❌ Error in segmentImage:', error);
      throw error;
    }
  }

  /**
   * Edit a specific layer using AI prompt
   * @param originalImage - Base64 encoded original image
   * @param maskImage - Base64 encoded mask for the layer to edit
   * @param prompt - User's editing prompt
   * @returns Edited image and new layer segmentation
   */
  async editLayer(
    originalImage: string,
    maskImage: string,
    prompt: string
  ): Promise<EditAPIResponse> {
    try {
      console.log('✏️ Calling EDIT_API with prompt:', prompt);

      // Create AbortController for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 300000); // 5 minutes timeout

      try {
        const response = await fetch(this.editApiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            original_image: originalImage,
            mask_image: maskImage,
            prompt: prompt,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`EDIT_API failed: ${response.status} - ${errorText}`);
        }

        const data: EditAPIResponse = await response.json();

        console.log(`✅ EDIT_API returned edited image with ${data.new_layers.length} new layers`);
        return data;
      } catch (fetchError: any) {
        clearTimeout(timeoutId);
        if (fetchError.name === 'AbortError') {
          throw new Error('Request timeout after 5 minutes');
        }
        throw fetchError;
      }
    } catch (error) {
      console.error('❌ Error in editLayer:', error);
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
  base64ToDataUri(base64: string, mimeType: string = 'image/png'): string {
    // Remove data URI prefix if present
    const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, '');
    return `data:${mimeType};base64,${cleanBase64}`;
  }
}

export default new LayerSegmentationService();
