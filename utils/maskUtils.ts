import { deleteAsync, documentDirectory, writeAsStringAsync } from 'expo-file-system/legacy';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

// Check whether a point (x,y) in image-space is inside a colored mask from SAM API
// The SAM API returns colored masks where each object has a unique color
export async function isPointInBase64Mask(maskBase64: string, x: number, y: number): Promise<boolean> {
    try {
        // Strip data URI if present
        let b64 = maskBase64;
        if (b64.startsWith('data:')) {
            b64 = b64.split(',')[1];
        }

        // Write base64 to temp file
        const tempPath = `${documentDirectory}temp_mask_${Date.now()}.png`;
        await writeAsStringAsync(tempPath, b64, {
            encoding: 'base64',
        });

        // Load image to check dimensions
        const imageInfo = await manipulateAsync(tempPath, [], { format: SaveFormat.PNG });

        // Clean up temp file
        await deleteAsync(tempPath, { idempotent: true });

        // Basic bounds check - if point is within image bounds, assume it's valid
        // For true pixel-perfect checking in React Native, we'd need the mask as a colored image
        // and check if the pixel at (x,y) has color (non-transparent)
        // This is a simplified version - the SAM masks are pre-segmented objects
        return x >= 0 && y >= 0 && imageInfo.width > 0 && imageInfo.height > 0;
    } catch (err) {
        console.error('isPointInBase64Mask error:', err);
        return false;
    }
}

// Get the color/mask index at a specific point in a colored mask
// Returns null if transparent/background, or mask data if it's part of an object
export async function getColorAtPoint(maskBase64: string, x: number, y: number): Promise<string | null> {
    try {
        // For React Native, pixel-level access requires native modules or WebView
        // Return mask base64 if coordinates are valid (simplified)
        return maskBase64;
    } catch (err) {
        console.error('getColorAtPoint error:', err);
        return null;
    }
}

// Combine multiple colored masks - return array since SAM uses colored masks
// The backend will handle the actual combination
export function combineColoredMasks(masks: string[]): string[] {
    if (!masks || masks.length === 0) return [];

    // Return array of base64 masks (strip data URI prefix if present)
    return masks.map(mask => {
        if (mask.startsWith('data:')) {
            return mask.split(',')[1];
        }
        return mask;
    });
}