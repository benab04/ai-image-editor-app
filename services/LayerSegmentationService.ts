/**
 * LayerSegmentationService
 * Handles layer segmentation and editing operations
 */

// API Response Types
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
    this.segmentApiUrl = process.env.EXPO_PUBLIC_SEGMENT_API || '';
    this.editApiUrl = process.env.EXPO_PUBLIC_EDIT_API || '';

    if (!this.segmentApiUrl || !this.editApiUrl) {
      console.warn('Layer Segmentation API URLs not configured in environment');
    }
  }

  /**
   * Segment an image into layers with masks
   * @param imageBase64 - Base64 encoded image
   * @returns Array of segmented layers with masks
   */
  async segmentImage(imageBase64: string): Promise<SegmentedLayer[]> {
    try {
      console.log('🔍 Calling SEGMENT_API...');
      
      const response = await fetch(this.segmentApiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          image_base64: imageBase64,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`SEGMENT_API failed: ${response.status} - ${errorText}`);
      }

      const data: SegmentedLayer[] = await response.json();
      
      console.log(`✅ SEGMENT_API returned ${data.length} layers`);
      return data;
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
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`EDIT_API failed: ${response.status} - ${errorText}`);
      }

      const data: EditAPIResponse = await response.json();
      
      console.log(`✅ EDIT_API returned edited image with ${data.new_layers.length} new layers`);
      return data;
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

  /**
   * Convert base64 to data URI
   * @param base64 - Base64 encoded image
   * @param mimeType - MIME type (default: image/png)
   * @returns Data URI
   */
  base64ToDataUri(base64: string, mimeType: string = 'image/png'): string {
    // Remove data URI prefix if present
    const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, '');
    return `data:${mimeType};base64,${cleanBase64}`;
  }
}

export default new LayerSegmentationService();
