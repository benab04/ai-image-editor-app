/**
 * ColorProcessingService - Pure frontend color/light adjustments
 * No backend API calls - all processing done on device using JavaScript
 */


export interface ColorAdjustments {
    brightness: number;    // -100 to 100
    contrast: number;      // -100 to 100
    saturation: number;    // -100 to 100
    hue: number;           // -180 to 180
    temperature: number;   // -100 to 100
    exposure: number;      // -100 to 100
    vibrance: number;      // -100 to 100
    highlights: number;    // -100 to 100
    shadows: number;       // -100 to 100
}

// Helper: Clamp value between min and max
const clamp = (val: number, min: number, max: number): number =>
    Math.max(min, Math.min(max, val));

// Helper: Clamp to 0-255 for RGB values
const clamp255 = (val: number): number => clamp(Math.round(val), 0, 255);

/**
 * Adjust brightness using convertScaleAbs equivalent
 * strength: 0.0 to 1.0 (0.5 = no change, <0.5 darker, >0.5 brighter)
 * Python: value = (strength - 0.5) * 200; cv2.convertScaleAbs(img, alpha=1, beta=value)
 */
const adjustBrightnessPixel = (r: number, g: number, b: number, strength: number): [number, number, number] => {
    const value = (strength - 0.5) * 200;
    return [
        clamp255(r + value),
        clamp255(g + value),
        clamp255(b + value),
    ];
};

/**
 * Adjust contrast using convertScaleAbs equivalent
 * strength: 0.0 to 1.0 (0.5 = no change, <0.5 lower, >0.5 higher)
 * Python: value = 0.5 + strength * 1.5; cv2.convertScaleAbs(img, alpha=value, beta=127*(1-value))
 */
const adjustContrastPixel = (r: number, g: number, b: number, strength: number): [number, number, number] => {
    const alpha = 0.5 + strength * 1.5;
    const beta = 127 * (1 - alpha);

    return [
        clamp255(r * alpha + beta),
        clamp255(g * alpha + beta),
        clamp255(b * alpha + beta),
    ];
};

/**
 * RGB to HSV conversion
 */
const rgbToHsv = (r: number, g: number, b: number): [number, number, number] => {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0, s = 0;
    const v = max;

    const d = max - min;
    s = max === 0 ? 0 : d / max;

    if (max !== min) {
        switch (max) {
            case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
            case g: h = ((b - r) / d + 2) / 6; break;
            case b: h = ((r - g) / d + 4) / 6; break;
        }
    }

    return [h, s, v];
};

/**
 * HSV to RGB conversion
 */
const hsvToRgb = (h: number, s: number, v: number): [number, number, number] => {
    let r, g, b;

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
        default: r = v; g = t; b = p;
    }

    return [
        clamp255(r * 255),
        clamp255(g * 255),
        clamp255(b * 255),
    ];
};

/**
 * Adjust saturation using HSV conversion
 * strength: 0.0 to 1.0 (0.5 = no change, <0.5 desaturate, >0.5 saturate)
 * Python: value = strength * 2.0; multiply S channel
 */
const adjustSaturationPixel = (r: number, g: number, b: number, strength: number): [number, number, number] => {
    const multiplier = strength * 2.0;
    const [h, s, v] = rgbToHsv(r, g, b);
    const newS = clamp(s * multiplier, 0, 1);
    return hsvToRgb(h, newS, v);
};

/**
 * Adjust hue rotation
 * degrees: -180 to 180
 */
const adjustHuePixel = (r: number, g: number, b: number, degrees: number): [number, number, number] => {
    const [h, s, v] = rgbToHsv(r, g, b);
    let newH = h + degrees / 360;
    if (newH > 1) newH -= 1;
    if (newH < 0) newH += 1;
    return hsvToRgb(newH, s, v);
};

/**
 * Adjust temperature (warm/cool)
 * amount: -100 to 100 (negative = cool, positive = warm)
 */
const adjustTemperaturePixel = (r: number, g: number, b: number, amount: number): [number, number, number] => {
    const factor = (amount / 100) * 30;
    return [
        clamp255(r + factor),
        clamp255(g),
        clamp255(b - factor),
    ];
};

/**
 * Adjust exposure (multiplicative brightness)
 * amount: -100 to 100
 */
const adjustExposurePixel = (r: number, g: number, b: number, amount: number): [number, number, number] => {
    const factor = Math.pow(2, amount / 100);
    return [
        clamp255(r * factor),
        clamp255(g * factor),
        clamp255(b * factor),
    ];
};

/**
 * Adjust vibrance (smart saturation - affects less saturated colors more)
 */
const adjustVibrancePixel = (r: number, g: number, b: number, amount: number): [number, number, number] => {
    const [h, s, v] = rgbToHsv(r, g, b);
    const boost = (1 - s) * (amount / 100);
    const newS = clamp(s + boost * (1 - s), 0, 1);
    return hsvToRgb(h, newS, v);
};

/**
 * Adjust highlights (bright areas)
 */
const adjustHighlightsPixel = (r: number, g: number, b: number, amount: number): [number, number, number] => {
    const [h, s, v] = rgbToHsv(r, g, b);
    if (v > 0.5) {
        const factor = (v - 0.5) * 2 * (amount / 100) * 0.3;
        const newV = clamp(v + factor, 0, 1);
        return hsvToRgb(h, s, newV);
    }
    return [r, g, b];
};

/**
 * Adjust shadows (dark areas)
 */
const adjustShadowsPixel = (r: number, g: number, b: number, amount: number): [number, number, number] => {
    const [h, s, v] = rgbToHsv(r, g, b);
    if (v < 0.5) {
        const factor = (0.5 - v) * 2 * (amount / 100) * 0.3;
        const newV = clamp(v + factor, 0, 1);
        return hsvToRgb(h, s, newV);
    }
    return [r, g, b];
};

/**
 * Apply all color adjustments to a single pixel
 */
const applyAdjustmentsToPixel = (
    r: number,
    g: number,
    b: number,
    adjustments: ColorAdjustments
): [number, number, number] => {
    let [nr, ng, nb] = [r, g, b];

    // Apply in a specific order (matching typical photo editor behavior)
    if (adjustments.exposure !== 0) {
        const strength = (adjustments.exposure + 100) / 200;
        [nr, ng, nb] = adjustExposurePixel(nr, ng, nb, adjustments.exposure);
    }

    if (adjustments.brightness !== 0) {
        const strength = (adjustments.brightness + 100) / 200;
        [nr, ng, nb] = adjustBrightnessPixel(nr, ng, nb, strength);
    }

    if (adjustments.contrast !== 0) {
        const strength = (adjustments.contrast + 100) / 200;
        [nr, ng, nb] = adjustContrastPixel(nr, ng, nb, strength);
    }

    if (adjustments.temperature !== 0) {
        [nr, ng, nb] = adjustTemperaturePixel(nr, ng, nb, adjustments.temperature);
    }

    if (adjustments.saturation !== 0) {
        const strength = (adjustments.saturation + 100) / 200;
        [nr, ng, nb] = adjustSaturationPixel(nr, ng, nb, strength);
    }

    if (adjustments.vibrance !== 0) {
        [nr, ng, nb] = adjustVibrancePixel(nr, ng, nb, adjustments.vibrance);
    }

    if (adjustments.hue !== 0) {
        [nr, ng, nb] = adjustHuePixel(nr, ng, nb, adjustments.hue);
    }

    if (adjustments.highlights !== 0) {
        [nr, ng, nb] = adjustHighlightsPixel(nr, ng, nb, adjustments.highlights);
    }

    if (adjustments.shadows !== 0) {
        [nr, ng, nb] = adjustShadowsPixel(nr, ng, nb, adjustments.shadows);
    }

    return [nr, ng, nb];
};

/**
 * Process image using expo-image-manipulator with pixel-level adjustments
 * This is a simplified approach - for better performance, consider using WebView with Canvas
 */
export class ColorProcessingService {
    /**
     * Apply color adjustments to an image
     * Returns processed image as base64 data URI
     */
    static async applyAdjustments(
        imageUri: string,
        adjustments: ColorAdjustments
    ): Promise<string | null> {
        try {
            console.log('🎨 ColorProcessingService: Starting frontend color processing...');

            // Check if any adjustments are needed
            const hasAdjustments = Object.values(adjustments).some(v => v !== 0);
            if (!hasAdjustments) {
                return imageUri;
            }

            // For React Native, we'll use a simpler approach with overlays
            // Full pixel manipulation would require Canvas API (WebView) or native module
            // For now, we'll combine multiple ImageManipulator operations

            // This is a workaround - we'll use the filter preview approach and capture it
            // For actual pixel manipulation, we'd need to process in a WebView with Canvas

            return imageUri; // Will be handled by preview overlay
        } catch (error) {
            console.error('🎨 ColorProcessingService error:', error);
            return null;
        }
    }

    /**
     * Generate filter styles for CSS-like filter effects (for preview)
     */
    static getFilterStyles(adjustments: ColorAdjustments) {
        return {
            brightness: 1 + (adjustments.brightness / 100),
            contrast: 1 + (adjustments.contrast / 100),
            saturation: 1 + (adjustments.saturation / 100),
            hueRotate: `${adjustments.hue}deg`,
            // Exposure as brightness multiplier
            exposureMultiplier: Math.pow(2, adjustments.exposure / 100),
            // Temperature as color shifts
            temperatureWarm: adjustments.temperature > 0 ? adjustments.temperature / 100 : 0,
            temperatureCool: adjustments.temperature < 0 ? Math.abs(adjustments.temperature) / 100 : 0,
        };
    }
}

