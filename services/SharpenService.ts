import { Skia } from '@shopify/react-native-skia';

// Define the Unsharp Mask Shader (GLSL)
// GPU-accelerated implementation that mimics Jimp's blur + sharpen logic
// Formula: result = original + (original - blurred) * amount
const sharpenShaderSource = `
uniform shader image;
uniform float amount; // Strength: 0.0 to 5.0 (1.0-2.0 for visible results)

half4 main(float2 xy) {
  // 1. Calculate stride for neighbor sampling (in pixel coordinates)
  // Stride controls the "blur radius" - increase for bolder sharpening
  float stride = 2.0; // Mimics blur(3) from Jimp
  
  // 2. Sample the Center pixel (Original)
  half4 center = image.eval(xy);
  
  // 3. Sample Neighbors to approximate a Gaussian Blur
  // We sample 4 neighbors (Up, Down, Left, Right)
  half4 top    = image.eval(xy + float2(0, -stride));
  half4 bottom = image.eval(xy + float2(0, stride));
  half4 left   = image.eval(xy + float2(-stride, 0));
  half4 right  = image.eval(xy + float2(stride, 0));
  
  // 4. Calculate the average (The Blurred version)
  half4 blurred = (center + top + bottom + left + right) / 5.0;
  
  // 5. Apply Unsharp Mask Formula:
  // Original + (Original - Blurred) * Amount
  // When amount is high, we boost edge differences
  half4 result = center + (center - blurred) * amount;
  
  // 6. Clamp values to valid range and ensure alpha remains opaque
  result = clamp(result, 0.0, 1.0);
  result.a = 1.0;
  
  return result;
}
`;

export class SharpenService {
    private static runtimeEffect: any = null;

    static getRuntimeEffect() {
        if (!this.runtimeEffect) {
            this.runtimeEffect = Skia.RuntimeEffect.Make(sharpenShaderSource);
        }
        return this.runtimeEffect;
    }

    static getSharpenShader(width: number, height: number, amount: number = 1.0) {
        const effect = this.getRuntimeEffect();
        if (!effect) {
            console.error('❌ Failed to create sharpen runtime effect');
            return null;
        }

        // console.log('🔧 Creating sharpen shader with amount:', amount);

        return {
            effect,
            uniforms: {
                amount
            }
        };
    }
}
