import Jimp from 'jimp';

// =======================
// HELPER FUNCTIONS
// =======================

/**
 * clamp value between 0 and 255
 */
const clamp255 = (val: number): number => Math.max(0, Math.min(255, Math.round(val)));

/**
 * RGB to HSV conversion (matches OpenCV behavior roughly)
 */
function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    const s = (max === 0 ? 0 : d / max);
    const v = max / 255;

    if (max !== min) {
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
    }
    return [h, s, v];
}

/**
 * HSV to RGB conversion
 */
function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
    let r = 0, g = 0, b = 0;
    const i = Math.floor(h * 6);
    const f = h * 6 - i;
    const p = v * (1 - s);
    const q = v * (1 - f * s);
    const t = v * (1 - (1 - f) * s);

    switch (i % 6) {
        case 0: r = v; g = t; b = p; break;
        case 1: r = q; g = v; b = p; break;
        case 2: r = p; g = v; b = t; break;
        case 3: r = p; g = q; b = v; break;
        case 4: r = t; g = p; b = v; break;
        case 5: r = v; g = p; b = q; break;
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

// =======================
// MANUAL ADJUSTMENT FUNCTIONS
// =======================

/**
 * Adjust brightness.
 * strength: 0.0 to 1.0 (0.5 = no change, <0.5 darker, >0.5 brighter)
 */
export async function adjustBrightness(img: Jimp, strength: number): Promise<Jimp> {
    const s = Math.max(0.0, Math.min(1.0, strength));
    // Python: value = (strength - 0.5) * 200
    const beta = (s - 0.5) * 200;

    const processed = img.clone();
    
    processed.scan(0, 0, processed.bitmap.width, processed.bitmap.height, (x, y, idx) => {
        // Red
        processed.bitmap.data[idx + 0] = clamp255(processed.bitmap.data[idx + 0] + beta);
        // Green
        processed.bitmap.data[idx + 1] = clamp255(processed.bitmap.data[idx + 1] + beta);
        // Blue
        processed.bitmap.data[idx + 2] = clamp255(processed.bitmap.data[idx + 2] + beta);
    });

    return processed;
}

/**
 * Adjust contrast.
 * strength: 0.0 to 1.0 (0.5 = no change, <0.5 lower contrast, >0.5 higher contrast)
 */
export async function adjustContrast(img: Jimp, strength: number): Promise<Jimp> {
    const s = Math.max(0.0, Math.min(1.0, strength));
    // Python: value = 0.5 + strength * 1.5
    // Python: alpha * pixel + beta, where beta = 127 * (1 - alpha)
    const alpha = 0.5 + s * 1.5;
    const beta = 127 * (1 - alpha);

    const processed = img.clone();

    processed.scan(0, 0, processed.bitmap.width, processed.bitmap.height, (x, y, idx) => {
        for (let i = 0; i < 3; i++) { // R, G, B
            const val = processed.bitmap.data[idx + i];
            processed.bitmap.data[idx + i] = clamp255(val * alpha + beta);
        }
    });

    return processed;
}

/**
 * Adjust saturation.
 * strength: 0.0 to 1.0 (0.5 = no change, <0.5 desaturate, >0.5 saturate)
 */
export async function adjustSaturation(img: Jimp, strength: number): Promise<Jimp> {
    const s_val = Math.max(0.0, Math.min(1.0, strength));
    // Python: value = strength * 2.0
    const multiplier = s_val * 2.0;

    const processed = img.clone();

    processed.scan(0, 0, processed.bitmap.width, processed.bitmap.height, (x, y, idx) => {
        const r = processed.bitmap.data[idx + 0];
        const g = processed.bitmap.data[idx + 1];
        const b = processed.bitmap.data[idx + 2];

        // Convert to HSV
        const [h, s, v] = rgbToHsv(r, g, b);

        // Modify Saturation (clamped to 0-1 for our normalized helper)
        let newS = s * multiplier;
        if (newS > 1) newS = 1;
        if (newS < 0) newS = 0;

        // Convert back to RGB
        const [newR, newG, newB] = hsvToRgb(h, newS, v);

        processed.bitmap.data[idx + 0] = clamp255(newR);
        processed.bitmap.data[idx + 1] = clamp255(newG);
        processed.bitmap.data[idx + 2] = clamp255(newB);
    });

    return processed;
}

/**
 * Adjust sharpness using unsharp masking.
 * strength: 0.0 to 1.0 (0.0 = no sharpening, 1.0 = max sharpening)
 */
export async function adjustSharpness(img: Jimp, strength: number): Promise<Jimp> {
    const s = Math.max(0.0, Math.min(1.0, strength));
    // Python: value = strength * 2.0
    const value = s * 2.0;

    if (value === 0) return img.clone();

    // 1. Create blurred version (Gaussian Blur approximation)
    // Jimp's blur(3) is roughly equivalent to cv2.GaussianBlur with sigma ~3
    const blurred = img.clone().blur(3);
    const original = img.clone();

    // 2. Weighted add: sharpened = img * (1 + value) + blurred * (-value)
    // Formula: pixel = orig + (orig - blurred) * value
    // This is equivalent to: pixel = orig * (1 + value) - blurred * value
    
    original.scan(0, 0, original.bitmap.width, original.bitmap.height, (x, y, idx) => {
        for (let i = 0; i < 3; i++) { // R, G, B
            const origVal = original.bitmap.data[idx + i];
            const blurVal = blurred.bitmap.data[idx + i];
            
            // Apply unsharp mask formula
            const sharpenedVal = origVal * (1 + value) + blurVal * (-value);
            
            original.bitmap.data[idx + i] = clamp255(sharpenedVal);
        }
    });

    return original;
}

// =======================
// MAIN EXECUTION EXAMPLE
// =======================

(async () => {
    try {
        const imagePath = 'image_with_box.jpg'; // Ensure this file exists
        const img = await Jimp.read(imagePath);
        
        console.log("Processing images...");

        // 1. Brightness
        const brightImg = await adjustBrightness(img, 0.8);
        await brightImg.writeAsync('output_bright.jpg');
        console.log("- Saved output_bright.jpg");

        // 2. Contrast
        const contrastImg = await adjustContrast(img, 0.8);
        await contrastImg.writeAsync('output_contrast.jpg');
        console.log("- Saved output_contrast.jpg");

        // 3. Saturation
        const satImg = await adjustSaturation(img, 0.0); // Black and white
        await satImg.writeAsync('output_saturation.jpg');
        console.log("- Saved output_saturation.jpg");

        // 4. Sharpness
        const sharpImg = await adjustSharpness(img, 1.0);
        await sharpImg.writeAsync('output_sharpness.jpg');
        console.log("- Saved output_sharpness.jpg");

    } catch (error) {
        console.error("Error processing image:", error);
    }
})();   