import axios from 'axios';
import { readAsStringAsync } from 'expo-file-system/legacy';

const API_BASE = 'http://10.145.35.211:8001';

export type ChatMessage = {
  from: 'user' | 'ai';
  text: string;
};

export type AIServiceResponse = {
  success: boolean;
  imageUri?: string;
  errorMessage?: string;
};

export class StyleTransferByTextandImageService {
  /**
   * Convert URI to base64 string
   */
  static async toBase64(uri: string): Promise<string> {
    try {
      if (uri.startsWith('data:')) {
        const parts = uri.split(',');
        if (parts.length > 1) {
          return parts[1];
        }
      }

      const base64String = await readAsStringAsync(uri, {
        encoding: 'base64'
      });
      return base64String;
    } catch (error) {
      console.error('Error reading file:', error);
      throw new Error('Failed to read image file');
    }
  }

  /**
   * Style transfer using text prompt
   */
  static async styleTransferByText(
    sourceImageUri: string,
    prompt: string
  ): Promise<AIServiceResponse> {
    try {
      const imgBase64 = await this.toBase64(sourceImageUri);

      const response = await axios.post(`${API_BASE}/api/style-transfer-by-text`, {
        source_image: imgBase64,
        prompt: prompt.trim()
      });

      let resultBase64 = response.data?.result_image || response.data?.result || response.data;

      if (resultBase64 && typeof resultBase64 === "string") {
        if (resultBase64.startsWith('data:')) {
          resultBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${resultBase64}`;
        return {
          success: true,
          imageUri
        };
      } else {
        let errMessage = "Could not process image.";
        if (response.data && response.data.detail && response.data.detail[0]?.msg) {
          errMessage = response.data.detail[0].msg;
        }
        return {
          success: false,
          errorMessage: errMessage
        };
      }
    } catch (err: any) {
      let errMessage = "Image editing failed. Please try again.";
      console.error('Error during style transfer by text:', err);
      if (err.response?.data && err.response.data.detail && err.response.data.detail[0]?.msg) {
        errMessage = err.response.data.detail[0].msg;
      }
      return {
        success: false,
        errorMessage: errMessage
      };
    }
  }

  /**
   * Style transfer using reference image
   */
  static async styleTransferByImage(
    sourceImageUri: string,
    referenceImageUri: string
  ): Promise<AIServiceResponse> {
    try {
      const sourceBase64 = await this.toBase64(sourceImageUri);
      const refBase64 = await this.toBase64(referenceImageUri);

      const response = await axios.post(`${API_BASE}/api/style-transfer-by-image`, {
        source_image: sourceBase64,
        target_image: refBase64
      });

      let resultBase64 = response.data?.result_image || response.data?.result || response.data;

      if (resultBase64 && typeof resultBase64 === "string") {
        if (resultBase64.startsWith('data:')) {
          resultBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${resultBase64}`;
        return {
          success: true,
          imageUri
        };
      } else {
        let errMessage = "Could not process images.";
        if (response.data && response.data.detail && response.data.detail[0]?.msg) {
          errMessage = response.data.detail[0].msg;
        }
        return {
          success: false,
          errorMessage: errMessage
        };
      }
    } catch (err: any) {
      let errMessage = "Style transfer failed. Please try again.";
      console.error('Error during style transfer by image:', err);
      if (err.response?.data && err.response.data.detail && err.response.data.detail[0]?.msg) {
        errMessage = err.response.data.detail[0].msg;
      }
      return {
        success: false,
        errorMessage: errMessage
      };
    }
  }

  /**
   * Demo function for canvas operations (when no image exists)
   * This will be replaced with actual canvas drawing APIs
   */
  static async canvasOperation(
    prompt: string,
    canvasData?: any
  ): Promise<AIServiceResponse> {
    try {
      // Demo API call - replace with actual canvas API
      const response = await axios.post(`${API_BASE}/api/canvas-generate`, {
        prompt: prompt.trim(),
        canvas_data: canvasData || {}
      });

      let resultBase64 = response.data?.result_image || response.data?.result || response.data;

      if (resultBase64 && typeof resultBase64 === "string") {
        if (resultBase64.startsWith('data:')) {
          resultBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${resultBase64}`;
        return {
          success: true,
          imageUri
        };
      } else {
        return {
          success: false,
          errorMessage: "Could not generate image from canvas."
        };
      }
    } catch (err: any) {
      console.error('Error during canvas operation:', err);
      return {
        success: false,
        errorMessage: "Canvas operation failed. This feature is coming soon!"
      };
    }
  }

  /**
   * Background removal
   */
  static async removeBackground(
    sourceImageUri: string
  ): Promise<AIServiceResponse> {
    try {
      const imgBase64 = await this.toBase64(sourceImageUri);

      const response = await axios.post(`${API_BASE}/api/remove-background`, {
        source_image: imgBase64
      });

      let resultBase64 = response.data?.result_image || response.data?.result || response.data;

      if (resultBase64 && typeof resultBase64 === "string") {
        if (resultBase64.startsWith('data:')) {
          resultBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${resultBase64}`;
        return {
          success: true,
          imageUri
        };
      } else {
        return {
          success: false,
          errorMessage: "Could not remove background."
        };
      }
    } catch (err: any) {
      console.error('Error during background removal:', err);
      return {
        success: false,
        errorMessage: "Background removal failed."
      };
    }
  }

  /**
   * Object removal
   */
  static async removeObject(
    sourceImageUri: string,
    maskData: any
  ): Promise<AIServiceResponse> {
    try {
      const imgBase64 = await this.toBase64(sourceImageUri);

      const response = await axios.post(`${API_BASE}/api/remove-object`, {
        source_image: imgBase64,
        mask: maskData
      });

      let resultBase64 = response.data?.result_image || response.data?.result || response.data;

      if (resultBase64 && typeof resultBase64 === "string") {
        if (resultBase64.startsWith('data:')) {
          resultBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${resultBase64}`;
        return {
          success: true,
          imageUri
        };
      } else {
        return {
          success: false,
          errorMessage: "Could not remove object."
        };
      }
    } catch (err: any) {
      console.error('Error during object removal:', err);
      return {
        success: false,
        errorMessage: "Object removal failed."
      };
    }
  }
}
