import { decode } from 'base64-arraybuffer';
import * as ImageManipulator from 'expo-image-manipulator';

// Preprocess image for MobileSAM
export const preprocessImageForSAM = async (
    imageUri: string,
    targetSize: number = 1024
): Promise<{ imageData: Float32Array; originalWidth: number; originalHeight: number }> => {
    try {
        // Step 1: Resize image to target size
        const manipResult = await ImageManipulator.manipulateAsync(
            imageUri,
            [{ resize: { width: targetSize, height: targetSize } }],
            { format: ImageManipulator.SaveFormat.PNG, base64: true }
        );

        if (!manipResult.base64) {
            throw new Error('Failed to get base64 from image');
        }

        // Step 2: Decode base64 to get raw pixel data
        const imageBuffer = decode(manipResult.base64);
        const pixelData = new Uint8Array(imageBuffer);

        // Step 3: Extract RGB channels and normalize to [-1, 1] or [0, 1]
        // MobileSAM typically expects normalized RGB in CHW format
        const imageData = new Float32Array(3 * targetSize * targetSize);

        // PNG is RGBA, so we skip alpha channel
        let idx = 0;
        for (let i = 0; i < pixelData.length; i += 4) {
            if (idx >= targetSize * targetSize) break;

            // Normalize to [0, 1] range
            const r = pixelData[i] / 255.0;
            const g = pixelData[i + 1] / 255.0;
            const b = pixelData[i + 2] / 255.0;

            // Convert HWC to CHW format
            imageData[idx] = r;                                    // R channel
            imageData[targetSize * targetSize + idx] = g;          // G channel
            imageData[2 * targetSize * targetSize + idx] = b;      // B channel

            idx++;
        }

        return {
            imageData,
            originalWidth: manipResult.width,
            originalHeight: manipResult.height,
        };
    } catch (error) {
        console.error('Image preprocessing error:', error);
        throw error;
    }
};

// Convert mask tensor to base64 PNG image
export const maskTensorToBase64 = async (
    maskData: Float32Array,
    width: number,
    height: number,
    threshold: number = 0.5
): Promise<string> => {
    try {
        // Create RGBA pixel data
        const pixels: number[] = [];

        for (let i = 0; i < maskData.length; i++) {
            const maskValue = maskData[i] > threshold ? 255 : 0;

            // White object on transparent background
            pixels.push(maskValue, maskValue, maskValue, maskValue);
        }

        // Convert to Uint8Array
        const pixelArray = new Uint8Array(pixels);

        // Create a temporary canvas-like structure
        // We'll save this as a base64 PNG using ImageManipulator

        // For now, return a simple data URI
        // In production, you'd use a proper PNG encoder
        const base64 = btoa(String.fromCharCode(...pixelArray));

        return `data:image/png;base64,${base64}`;
    } catch (error) {
        console.error('Mask conversion error:', error);
        throw error;
    }
};

// Alternative: Use canvas to create proper PNG
// export const maskToImageUri = async (
//     maskData: Float32Array,
//     width: number,
//     height: number
// ): Promise<string> => {
//     // Create a temporary file with RGBA data
//     const rgbaData = new Uint8Array(width * height * 4);

//     for (let i = 0; i < width * height; i++) {
//         const alpha = maskData[i] > 0.5 ? 255 : 0;
//         rgbaData[i * 4] = 255;       // R
//         rgbaData[i * 4 + 1] = 255;   // G
//         rgbaData[i * 4 + 2] = 255;   // B
//         rgbaData[i * 4 + 3] = alpha; // A
//     }

//     // Save to temp file
//     const tempPath = `${FileSystem.cacheDirectory}mask_${Date.now()}.raw`;
//     await FileSystem.writeAsStringAsync(
//         tempPath,
//         btoa(String.fromCharCode(...rgbaData)),
//         { encoding: FileSystem.EncodingType.Base64 }
//     );

//     return tempPath;
// };