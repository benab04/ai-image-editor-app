import axios from 'axios';

const API_BASE = 'https://uditangshu--adobe-backend-api-fastapi-app.modal.run'; // Your API base URL
// const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3000'; // Your API base URL

export interface AdjustmentResult {
  success: boolean;
  imageUri?: string;
  errorMessage?: string;
}

export class ImageAdjustmentService {

  private static async callAdjustmentAPI(
    imageUri: string,
    adjustmentType: 'brightness' | 'contrast' | 'saturation' | 'sharpen' | 'blur',
    strength: number
  ): Promise<AdjustmentResult> {
    try {
      // Ensure image has data URI prefix
      let base64Image = imageUri;
      if (!imageUri.startsWith('data:')) {
        base64Image = `data:image/jpeg;base64,${imageUri}`;
      }

      const endpoint = `/adjust/${adjustmentType}`;

      const response = await axios.post(`${API_BASE}${endpoint}`, {
        image: base64Image,
        strength: strength
      }, {
        timeout: 60000, // 60 seconds
        headers: {
          'Content-Type': 'application/json'
        }
      });

      const processedImage = response.data?.processed_image;

      if (processedImage && typeof processedImage === "string") {
        return {
          success: true,
          imageUri: processedImage
        };
      } else {
        return {
          success: false,
          errorMessage: "No processed image returned from API"
        };
      }
    } catch (error: any) {
      console.error(`❌ Error calling ${adjustmentType} API:`, error);

      let errMessage = `${adjustmentType} adjustment failed`;

      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        errMessage = "Request timeout. Please try again.";
      } else if (error.response?.status === 500) {
        errMessage = "Server error. Please try again later.";
      } else if (error.message) {
        errMessage = error.message;
      }

      return {
        success: false,
        errorMessage: errMessage
      };
    }
  }

  static async adjustBrightness(imageUri: string, strength: number): Promise<AdjustmentResult> {
    console.log(`🔆 Adjusting brightness: ${strength}`);
    return await this.callAdjustmentAPI(imageUri, 'brightness', strength);
  }

  static async adjustContrast(imageUri: string, strength: number): Promise<AdjustmentResult> {
    console.log(`🎚️ Adjusting contrast: ${strength}`);
    return await this.callAdjustmentAPI(imageUri, 'contrast', strength);
  }

  static async adjustSaturation(imageUri: string, strength: number): Promise<AdjustmentResult> {
    console.log(`🌈 Adjusting saturation: ${strength}`);
    return await this.callAdjustmentAPI(imageUri, 'saturation', strength);
  }

  static async adjustSharpness(imageUri: string, strength: number): Promise<AdjustmentResult> {
    console.log(`✨ Adjusting sharpness: ${strength}`);
    return await this.callAdjustmentAPI(imageUri, 'sharpen', strength);
  }

  static async adjustBlur(imageUri: string, strength: number): Promise<AdjustmentResult> {
    console.log(`💫 Adjusting blur: ${strength}`);
    return await this.callAdjustmentAPI(imageUri, 'blur', strength);
  }

  static async applyAdjustment(
    imageUri: string,
    adjustmentType: 'brightness' | 'contrast' | 'saturation' | 'sharpen' | 'blur',
    strength: number
  ): Promise<AdjustmentResult> {
    console.log(`🎨 Applying ${adjustmentType} adjustment with strength ${strength}`);

    switch (adjustmentType) {
      case 'brightness':
        return await this.adjustBrightness(imageUri, strength);
      case 'contrast':
        return await this.adjustContrast(imageUri, strength);
      case 'saturation':
        return await this.adjustSaturation(imageUri, strength);
      case 'sharpen':
        return await this.adjustSharpness(imageUri, strength);
      case 'blur':
        return await this.adjustBlur(imageUri, strength);
      default:
        return {
          success: false,
          errorMessage: `Unknown adjustment type: ${adjustmentType}`,
        };
    }
  }
}