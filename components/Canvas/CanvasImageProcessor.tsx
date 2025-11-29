import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { ColorAdjustments } from '../../services/ColorProcessingService';

interface CanvasImageProcessorProps {
    imageUri: string;
    adjustments: ColorAdjustments;
    onProcessed: (processedUri: string) => void;
    visible?: boolean;
}

/**
 * CanvasImageProcessor - Uses WebView with Canvas for pixel-perfect image processing
 * Matches the exact algorithms from the backend Python code
 */
export default function CanvasImageProcessor({
    imageUri,
    adjustments,
    onProcessed,
    visible = false,
}: CanvasImageProcessorProps) {
    const webViewRef = useRef<WebView>(null);

    useEffect(() => {
        if (visible && imageUri && webViewRef.current) {
            processImage();
        }
    }, [visible, imageUri, adjustments]);

    const processImage = () => {
        const html = `
<!DOCTYPE html>
<html>
<head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background:#000;">
    <canvas id="canvas"></canvas>
    <script>
        const canvas = document.getElementById('canvas');
        const ctx = canvas.getContext('2d');
        
        const adjustments = ${JSON.stringify(adjustments)};
        const imageUri = ${JSON.stringify(imageUri)};
        
        const img = new Image();
        img.crossOrigin = 'anonymous';
        
        img.onload = function() {
            canvas.width = img.width;
            canvas.height = img.height;
            
            ctx.drawImage(img, 0, 0);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            
            // Helper functions
            const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
            const clamp255 = (val) => clamp(Math.round(val), 0, 255);
            
            // Brightness adjustment
            const adjustBrightness = (r, g, b, strength) => {
                const value = (strength - 0.5) * 200;
                return [
                    clamp255(r + value),
                    clamp255(g + value),
                    clamp255(b + value)
                ];
            };
            
            // Contrast adjustment
            const adjustContrast = (r, g, b, strength) => {
                const alpha = 0.5 + strength * 1.5;
                const beta = 127 * (1 - alpha);
                return [
                    clamp255(r * alpha + beta),
                    clamp255(g * alpha + beta),
                    clamp255(b * alpha + beta)
                ];
            };
            
            // RGB to HSV
            const rgbToHsv = (r, g, b) => {
                r /= 255; g /= 255; b /= 255;
                const max = Math.max(r, g, b);
                const min = Math.min(r, g, b);
                let h = 0, s = 0;
                const v = max;
                const d = max - min;
                s = max === 0 ? 0 : d / max;
                
                if (max !== min) {
                    switch(max) {
                        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
                        case g: h = ((b - r) / d + 2) / 6; break;
                        case b: h = ((r - g) / d + 4) / 6; break;
                    }
                }
                return [h, s, v];
            };
            
            // HSV to RGB
            const hsvToRgb = (h, s, v) => {
                let r, g, b;
                const i = Math.floor(h * 6);
                const f = h * 6 - i;
                const p = v * (1 - s);
                const q = v * (1 - f * s);
                const t = v * (1 - (1 - f) * s);
                
                switch(i % 6) {
                    case 0: r = v; g = t; b = p; break;
                    case 1: r = q; g = v; b = p; break;
                    case 2: r = p; g = v; b = t; break;
                    case 3: r = p; g = q; b = v; break;
                    case 4: r = t; g = p; b = v; break;
                    case 5: r = v; g = p; b = q; break;
                }
                return [clamp255(r * 255), clamp255(g * 255), clamp255(b * 255)];
            };
            
            // Saturation adjustment
            const adjustSaturation = (r, g, b, strength) => {
                const multiplier = strength * 2.0;
                const [h, s, v] = rgbToHsv(r, g, b);
                const newS = clamp(s * multiplier, 0, 1);
                return hsvToRgb(h, newS, v);
            };
            
            // Hue adjustment
            const adjustHue = (r, g, b, degrees) => {
                const [h, s, v] = rgbToHsv(r, g, b);
                let newH = h + degrees / 360;
                if (newH > 1) newH -= 1;
                if (newH < 0) newH += 1;
                return hsvToRgb(newH, s, v);
            };
            
            // Temperature adjustment
            const adjustTemperature = (r, g, b, amount) => {
                const factor = (amount / 100) * 30;
                return [
                    clamp255(r + factor),
                    clamp255(g),
                    clamp255(b - factor)
                ];
            };
            
            // Exposure adjustment
            const adjustExposure = (r, g, b, amount) => {
                const factor = Math.pow(2, amount / 100);
                return [
                    clamp255(r * factor),
                    clamp255(g * factor),
                    clamp255(b * factor)
                ];
            };
            
            // Vibrance adjustment
            const adjustVibrance = (r, g, b, amount) => {
                const [h, s, v] = rgbToHsv(r, g, b);
                const boost = (1 - s) * (amount / 100);
                const newS = clamp(s + boost * (1 - s), 0, 1);
                return hsvToRgb(h, newS, v);
            };
            
            // Highlights adjustment
            const adjustHighlights = (r, g, b, amount) => {
                const [h, s, v] = rgbToHsv(r, g, b);
                if (v > 0.5) {
                    const factor = (v - 0.5) * 2 * (amount / 100) * 0.3;
                    const newV = clamp(v + factor, 0, 1);
                    return hsvToRgb(h, s, newV);
                }
                return [r, g, b];
            };
            
            // Shadows adjustment
            const adjustShadows = (r, g, b, amount) => {
                const [h, s, v] = rgbToHsv(r, g, b);
                if (v < 0.5) {
                    const factor = (0.5 - v) * 2 * (amount / 100) * 0.3;
                    const newV = clamp(v + factor, 0, 1);
                    return hsvToRgb(h, s, newV);
                }
                return [r, g, b];
            };
            
            // Apply all adjustments to each pixel
            for (let i = 0; i < data.length; i += 4) {
                let r = data[i];
                let g = data[i + 1];
                let b = data[i + 2];
                
                // Apply in order
                if (adjustments.exposure !== 0) {
                    [r, g, b] = adjustExposure(r, g, b, adjustments.exposure);
                }
                if (adjustments.brightness !== 0) {
                    const strength = (adjustments.brightness + 100) / 200;
                    [r, g, b] = adjustBrightness(r, g, b, strength);
                }
                if (adjustments.contrast !== 0) {
                    const strength = (adjustments.contrast + 100) / 200;
                    [r, g, b] = adjustContrast(r, g, b, strength);
                }
                if (adjustments.temperature !== 0) {
                    [r, g, b] = adjustTemperature(r, g, b, adjustments.temperature);
                }
                if (adjustments.saturation !== 0) {
                    const strength = (adjustments.saturation + 100) / 200;
                    [r, g, b] = adjustSaturation(r, g, b, strength);
                }
                if (adjustments.vibrance !== 0) {
                    [r, g, b] = adjustVibrance(r, g, b, adjustments.vibrance);
                }
                if (adjustments.hue !== 0) {
                    [r, g, b] = adjustHue(r, g, b, adjustments.hue);
                }
                if (adjustments.highlights !== 0) {
                    [r, g, b] = adjustHighlights(r, g, b, adjustments.highlights);
                }
                if (adjustments.shadows !== 0) {
                    [r, g, b] = adjustShadows(r, g, b, adjustments.shadows);
                }
                
                data[i] = r;
                data[i + 1] = g;
                data[i + 2] = b;
            }
            
            ctx.putImageData(imageData, 0, 0);
            const processedDataUri = canvas.toDataURL('image/png');
            
            // Send result back to React Native
            window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'processed',
                uri: processedDataUri
            }));
        };
        
        img.onerror = function(error) {
            window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'error',
                error: 'Failed to load image'
            }));
        };
        
        img.src = imageUri;
    </script>
</body>
</html>
    `;

        webViewRef.current?.injectJavaScript(`
      (function() {
        const event = new Event('load');
        window.dispatchEvent(event);
      })();
    `);
    };

    const handleMessage = (event: any) => {
        try {
            const data = JSON.parse(event.nativeEvent.data);
            if (data.type === 'processed' && data.uri) {
                onProcessed(data.uri);
            }
        } catch (error) {
            console.error('Error processing message:', error);
        }
    };

    return (
        <View style={styles.container}>
            <WebView
                ref={webViewRef}
                source={{ html: '' }}
                onMessage={handleMessage}
                style={styles.webView}
                javaScriptEnabled={true}
                domStorageEnabled={true}
                startInLoadingState={false}
                scrollEnabled={false}
                showsVerticalScrollIndicator={false}
                showsHorizontalScrollIndicator={false}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        width: 1,
        height: 1,
        opacity: 0,
        overflow: 'hidden',
    },
    webView: {
        width: 1,
        height: 1,
    },
});

