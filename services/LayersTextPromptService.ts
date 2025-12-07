/**
 * LayersTextPromptService
 * Handles text-based image editing for specific layer masks
 */

import axios from 'axios';
import toast from 'react-hot-toast';
import { appendImageToFormData, getFormDataAxiosConfig } from '../utils/formDataUtils';

const API_BASE = process.env.EXPO_PUBLIC_ADOBE_API_BASE;
const LAYERS_TEXT_PROMPT_API = `${API_BASE}/api/v1/layers_text_prompt`;

export interface LayersTextPromptRequest {
  mask: string; // Image URI (file:// or data:) for the mask
  prompt: string; // User's text prompt
}

export interface LayersTextPromptResponse {
  image_base64: string; // base64 - the edited image that replaces only the mask area
}

class LayersTextPromptService {
  private apiUrl: string;

  constructor() {
    this.apiUrl = LAYERS_TEXT_PROMPT_API;

    if (!this.apiUrl) {
      console.warn('Layers Text Prompt API URL not configured in environment');
    }
  }

  /**
   * Edit a layer mask using text prompt
   * @param maskUri - Image URI (file:// or data:) for the mask
   * @param prompt - User's text prompt
   * @returns Edited image as base64 (replaces only the mask area)
   */
  async editMaskWithPrompt(
    maskUri: string,
    prompt: string
  ): Promise<LayersTextPromptResponse> {
    try {
      console.log('✏️ Calling LAYERS_TEXT_PROMPT_API with prompt:', prompt);

      const formData = new FormData();

      // Append mask image as multipart/form-data
      await appendImageToFormData(formData, 'mask', maskUri, {
        name: 'mask.jpg',
        type: 'image/jpeg',
      });

      // Append prompt as string
      formData.append('prompt', prompt);

      console.log('🔍 Layers Text Prompt API formData prepared with mask and prompt');

      const response = await axios.post(
        this.apiUrl,
        formData,
        {
          timeout: 300000, // 5 minutes timeout
          ...getFormDataAxiosConfig(),
        }
      );

      if (response.status !== 200) {
        throw new Error(`LAYERS_TEXT_PROMPT_API failed: ${response.status}`);
      }

      const responseData = response.data;
      console.log('🔍 LAYERS_TEXT_PROMPT_API response structure:', Object.keys(responseData));

      // Handle different response structures
      let imageBase64: string;
      if (responseData.result && responseData.result.image_base64) {
        // Response is wrapped in 'result' object
        imageBase64 = responseData.result.image_base64;
      } else if (responseData.image_base64) {
        // Response has image_base64 directly
        imageBase64 = responseData.image_base64;
      } else {
        console.error('❌ Unexpected LAYERS_TEXT_PROMPT_API response structure:', responseData);
        throw new Error('No image_base64 in API response');
      }

      const data: LayersTextPromptResponse = {
        image_base64: imageBase64,
      };

      console.log(`✅ LAYERS_TEXT_PROMPT_API returned edited image`);
      return data;
    } catch (error: any) {
      console.error('❌ Error in editMaskWithPrompt:', error);
      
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
   * Convert base64 to data URI
   */
  base64ToDataUri(base64: string, mimeType: string = 'image/png'): string {
    // Remove data URI prefix if present
    const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, '');
    return `data:${mimeType};base64,${cleanBase64}`;
  }
}

export default new LayersTextPromptService();

