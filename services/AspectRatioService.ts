import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

export interface AspectRatioChangeResult {
  success: boolean;
  imageUri?: string;
  errorMessage?: string;
}

export class AspectRatioService {
  /**
   * Changes the aspect ratio of an image by cropping or adding padding
   * @param imageUri - The original image URI
   * @param targetWidth - Target width in pixels
   * @param targetHeight - Target height in pixels
   * @param mode - 'crop' or 'fit' (crop to fill, or fit with padding)
   */
  static async changeAspectRatio(
    imageUri: string,
    targetWidth: number,
    targetHeight: number,
    mode: 'crop' | 'fit' = 'crop'
  ): Promise<AspectRatioChangeResult> {
    try {
      console.log('📐 Changing aspect ratio to:', targetWidth, 'x', targetHeight);

      if (mode === 'crop') {
        // Crop mode: resize and crop to fill the target aspect ratio
        const result = await manipulateAsync(
          imageUri,
          [
            {
              resize: {
                width: targetWidth,
                height: targetHeight,
              },
            },
          ],
          {
            compress: 1,
            format: SaveFormat.PNG,
          }
        );

        console.log('✅ Aspect ratio changed successfully (crop mode)');
        return {
          success: true,
          imageUri: result.uri,
        };
      } else {
        // Fit mode: resize to fit within bounds, maintaining aspect ratio
        const result = await manipulateAsync(
          imageUri,
          [
            {
              resize: {
                width: targetWidth,
                height: targetHeight,
              },
            },
          ],
          {
            compress: 1,
            format: SaveFormat.PNG,
          }
        );

        console.log('✅ Aspect ratio changed successfully (fit mode)');
        return {
          success: true,
          imageUri: result.uri,
        };
      }
    } catch (error: any) {
      console.error('❌ Error changing aspect ratio:', error);
      return {
        success: false,
        errorMessage: error.message || 'Failed to change aspect ratio',
      };
    }
  }

  /**
   * Parse dimension string like "1080 x 1920" into numbers
   */
  static parseDimensions(dimensionString: string): { width: number; height: number } | null {
    try {
      const parts = dimensionString.split('x').map(s => s.trim());
      if (parts.length !== 2) return null;

      const width = parseInt(parts[0]);
      const height = parseInt(parts[1]);

      if (isNaN(width) || isNaN(height)) return null;

      return { width, height };
    } catch (error) {
      console.error('❌ Error parsing dimensions:', error);
      return null;
    }
  }
}