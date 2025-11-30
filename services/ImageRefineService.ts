import axios from 'axios';

const BASE_URL = 'https://nikhita-interiit--kontinuouskontext-fastapi-app.modal.run';
const GENERATE_ENDPOINT = `${BASE_URL}/generate`;

interface RefineImageRequest {
    file: string; // base64 image
    prompt: string;
    slider_value: number; // 0.0 to 1.0
}

interface RefineImageResponse {
    success: boolean;
    image_base64?: string;
    message?: string;
    error?: string;
}

/**
 * Refine an image based on the original prompt and slider value
 * @param imageBase64 - Base64 encoded image
 * @param prompt - The original prompt used to generate the image
 * @param sliderValue - Value from 0-10 (will be converted to 0.0-1.0)
 * @returns Promise with refined image base64
 */
export async function refineImage(
    imageBase64: string,
    prompt: string,
    sliderValue: number
): Promise<string> {
    try {
        // Convert slider value from 0-10 to 0.0-1.0
        const normalizedValue = sliderValue / 10;

        console.log('🎨 Refining image with slider value:', sliderValue, '→', normalizedValue.toFixed(1));

        const payload: RefineImageRequest = {
            file: imageBase64,
            prompt: prompt,
            slider_value: normalizedValue,
        };

        const response = await axios.post<RefineImageResponse>(
            GENERATE_ENDPOINT,
            payload,
            {
                headers: {
                    'Content-Type': 'application/json',
                },
                timeout: 60000, // 60 second timeout
            }
        );

        if (response.data.success && response.data.image_base64) {
            console.log('✅ Image refined successfully');
            return response.data.image_base64;
        } else {
            throw new Error(response.data.error || response.data.message || 'Failed to refine image');
        }
    } catch (error: any) {
        console.error('❌ Image refinement error:', error.message);
        throw error;
    }
}
