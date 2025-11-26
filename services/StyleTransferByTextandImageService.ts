import axios from 'axios';
import { readAsStringAsync } from 'expo-file-system/legacy';

const API_BASE = 'http://10.145.35.211:8001';
const TIMEOUT_DURATION = 300000; // 5 minutes in milliseconds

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
   * Handle timeout errors consistently
   */
  private static handleTimeout(err: any): string {
    if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
      return "Request timeout after 5 minutes. The server took too long to respond. Please try again with a smaller image or simpler edit.";
    }
    return "";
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
      }, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json'
        }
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
      let errMessage = this.handleTimeout(err);
      
      if (!errMessage) {
        errMessage = "Image editing failed. Please try again.";
        console.error('Error during style transfer by text:', err);
        
        if (err.response?.status === 500) {
          errMessage = "Server error. Please try again later.";
        } else if (err.response?.status === 503) {
          errMessage = "Service unavailable. The server might be overloaded. Please try again later.";
        } else if (err.response?.data && err.response.data.detail && err.response.data.detail[0]?.msg) {
          errMessage = err.response.data.detail[0].msg;
        } else if (err.response?.data && err.response.data.error) {
          errMessage = err.response.data.error;
        }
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
      }, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json'
        }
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
      let errMessage = this.handleTimeout(err);
      
      if (!errMessage) {
        errMessage = "Style transfer failed. Please try again.";
        console.error('Error during style transfer by image:', err);
        
        if (err.response?.status === 500) {
          errMessage = "Server error. Please try again later.";
        } else if (err.response?.status === 503) {
          errMessage = "Service unavailable. The server might be overloaded. Please try again later.";
        } else if (err.response?.data && err.response.data.detail && err.response.data.detail[0]?.msg) {
          errMessage = err.response.data.detail[0].msg;
        } else if (err.response?.data && err.response.data.error) {
          errMessage = err.response.data.error;
        }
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
      }, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json'
        }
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
      let errMessage = this.handleTimeout(err);
      
      if (!errMessage) {
        errMessage = "Canvas operation failed. This feature is coming soon!";
        console.error('Error during canvas operation:', err);
        
        if (err.response?.status === 500) {
          errMessage = "Server error. Please try again later.";
        } else if (err.response?.status === 503) {
          errMessage = "Service unavailable. The server might be overloaded. Please try again later.";
        }
      }
      
      return {
        success: false,
        errorMessage: errMessage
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
      }, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json'
        }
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
      let errMessage = this.handleTimeout(err);
      
      if (!errMessage) {
        errMessage = "Background removal failed.";
        console.error('Error during background removal:', err);
        
        if (err.response?.status === 500) {
          errMessage = "Server error. Please try again later.";
        } else if (err.response?.status === 503) {
          errMessage = "Service unavailable. The server might be overloaded. Please try again later.";
        }
      }
      
      return {
        success: false,
        errorMessage: errMessage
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
      }, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json'
        }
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
      let errMessage = this.handleTimeout(err);
      
      if (!errMessage) {
        errMessage = "Object removal failed.";
        console.error('Error during object removal:', err);
        
        if (err.response?.status === 500) {
          errMessage = "Server error. Please try again later.";
        } else if (err.response?.status === 503) {
          errMessage = "Service unavailable. The server might be overloaded. Please try again later.";
        }
      }
      
      return {
        success: false,
        errorMessage: errMessage
      };
    }
  }
}