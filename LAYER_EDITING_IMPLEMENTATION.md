# Layer-Based Image Editing Implementation

## ✅ Implementation Complete

This document summarizes the end-to-end recursive layer-based image editing workflow that has been implemented.

---

## 🎯 **Workflow Overview**

### Phase 1: Image Upload & Automatic Segmentation
1. User uploads or captures an image in CanvasEditor
2. Image is automatically sent to SEGMENT_API
3. API returns layers with masks
4. Layers are displayed in LayersModal with thumbnails

### Phase 2: Recursive Layer Editing Loop
1. User clicks on a layer in LayersModal
2. PromptInputModal opens for the selected layer
3. User enters editing prompt (e.g., "make it red")
4. EDIT_API is called with:
   - `original_image`: current canvas image
   - `mask_image`: selected layer's mask
   - `prompt`: user's text
5. API returns:
   - `edited_image`: new canvas image
   - `new_layers`: fresh layer segmentation
6. Canvas and layers are updated
7. **Loop repeats** - user can select another layer and edit again

---

## 📁 **Files Created**

### 1. **`.env`** (Updated)
```properties
EXPO_PUBLIC_SEGMENT_API=http://10.145.15.245:8001/api/segment
EXPO_PUBLIC_EDIT_API=http://10.145.15.245:8001/api/edit
```

### 2. **`services/LayerSegmentationService.ts`** (New)
**Purpose**: Handle all API communication for segmentation and editing

**Key Methods**:
- `segmentImage(imageBase64)` - Segment image into layers
- `editLayer(originalImage, maskImage, prompt)` - Edit specific layer
- `convertImageToBase64(uri)` - Helper for image conversion
- `base64ToDataUri(base64)` - Convert base64 to data URI

**API Request/Response Types**:
```typescript
interface SegmentedLayer {
  layer_image: string; // base64
  mask_image: string;  // base64
}

interface EditAPIResponse {
  edited_image: string;
  new_layers: SegmentedLayer[];
}
```

### 3. **`utils/layerUtils.ts`** (New)
**Purpose**: Utility functions for layer transformations

**Key Functions**:
- `convertSegmentedLayersToLayers()` - Convert API format to app Layer format
- `extractBase64FromDataUri()` - Extract base64 from data URI
- `base64ToDataUri()` - Convert base64 to data URI
- `findLayerById()` - Find layer by ID
- `layerHasMask()` - Validate layer has mask
- `convertImageUriToBase64()` - Convert any image URI to base64

### 4. **`components/Canvas/PromptInputModal.tsx`** (New)
**Purpose**: Beautiful modal for users to enter editing prompts

**Features**:
- Text input with character counter (500 max)
- Quick suggestion chips for common edits
- Loading state during API call
- Keyboard-avoiding behavior
- Dark mode support

**Quick Suggestions**:
- "Make it colorful"
- "Remove object"
- "Change background"
- "Add glow effect"
- "Make it vintage"
- "Enhance details"

### 5. **`components/Canvas/Manual Editor Tools/LayersModal.tsx`** (Updated)

**Changes**:
- Added `maskUri?: string` to Layer interface
- Added `onLayerSelect` callback prop
- Added `selectedLayerId` prop
- Layer click now triggers selection callback and closes modal

**New Layer Interface**:
```typescript
interface Layer {
  id: string;
  uri: string;
  maskUri?: string;  // NEW: Store mask for editing
  name: string;
  visible: boolean;
  opacity: number;
}
```

### 6. **`components/Canvas/CanvasEditor.tsx`** (Updated)

**New Imports**:
```typescript
import LayerSegmentationService from '../../services/LayerSegmentationService';
import { convertSegmentedLayersToLayers, ... } from '../../utils/layerUtils';
import PromptInputModal from './PromptInputModal';
import LayersModal from './Manual Editor Tools/LayersModal';
```

**New State Variables**:
```typescript
const [layers, setLayers] = useState<Layer[]>([]);
const [selectedLayer, setSelectedLayer] = useState<Layer | null>(null);
const [showPromptInputModal, setShowPromptInputModal] = useState(false);
const [segmentationLoading, setSegmentationLoading] = useState(false);
const [editingLoading, setEditingLoading] = useState(false);
```

**New Functions**:

1. **`handleSegmentImage(imageUri)`**
   - Called automatically when image is uploaded/captured
   - Converts image to base64
   - Calls SEGMENT_API
   - Updates layers state

2. **`handleLayerSelect(layer)`**
   - Triggered when user clicks a layer
   - Sets selected layer
   - Opens PromptInputModal

3. **`handlePromptSubmit(prompt)`**
   - Called when user submits editing prompt
   - Calls EDIT_API with original image, mask, and prompt
   - Updates canvas image with edited result
   - Replaces layers with new segmentation
   - Allows recursive editing loop

**Integration Points**:
- ✅ Auto-segmentation on camera image (line ~975)
- ✅ Auto-segmentation on picked image (line ~1170)
- ✅ Updated LayersModal component (line ~2076)
- ✅ Added PromptInputModal (line ~2086)
- ✅ Updated loading overlay to show segmentation/editing status

---

## 🔄 **Data Flow**

```
📸 User Uploads Image
    ↓
🔍 Auto-call SEGMENT_API
    ↓
📋 Display Layers in LayersModal
    ↓
👆 User Selects Layer
    ↓
💬 PromptInputModal Opens
    ↓
✏️ User Enters Prompt → Submit
    ↓
🚀 Call EDIT_API(image, mask, prompt)
    ↓
✅ Receive edited_image + new_layers
    ↓
🔄 Update Canvas & Replace Layers
    ↓
♻️ LOOP: User can select another layer and repeat
```

---

## 🎨 **User Experience**

### Step-by-Step User Journey

1. **Upload Image**
   - User captures or picks an image
   - 🔄 "Segmenting image..." indicator shows
   - Layers automatically appear in LayersModal

2. **View Layers**
   - Tap layers button to open LayersModal
   - See thumbnails of all segmented layers
   - Each layer shows: thumbnail, name, visibility toggle, delete option

3. **Select & Edit Layer**
   - Tap on a layer thumbnail
   - PromptInputModal opens with layer name
   - Enter editing instruction or use quick suggestions
   - Tap "Apply Edit"

4. **See Results**
   - 🔄 "Editing layer..." indicator shows
   - Canvas updates with edited image
   - New layers replace old ones
   - Can immediately select another layer

5. **Recursive Loop**
   - Repeat steps 2-4 infinitely
   - Each edit generates fresh layers
   - Progressive refinement of the image

---

## 🛠️ **API Integration**

### SEGMENT_API
**Endpoint**: `http://10.145.15.245:8001/api/segment`

**Request**:
```json
{
  "image_base64": "iVBORw0KGgoAAAANSU..."
}
```

**Response**:
```json
[
  {
    "layer_image": "iVBORw0KGgoAAAANSU...",
    "mask_image": "iVBORw0KGgoAAAANSU..."
  },
  {
    "layer_image": "iVBORw0KGgoAAAANSU...",
    "mask_image": "iVBORw0KGgoAAAANSU..."
  }
]
```

### EDIT_API
**Endpoint**: `http://10.145.15.245:8001/api/edit`

**Request**:
```json
{
  "original_image": "iVBORw0KGgoAAAANSU...",
  "mask_image": "iVBORw0KGgoAAAANSU...",
  "prompt": "make it red"
}
```

**Response**:
```json
{
  "edited_image": "iVBORw0KGgoAAAANSU...",
  "new_layers": [
    {
      "layer_image": "iVBORw0KGgoAAAANSU...",
      "mask_image": "iVBORw0KGgoAAAANSU..."
    }
  ]
}
```

---

## 🔧 **Technical Details**

### State Management
- Layers stored in CanvasEditor state
- Each layer includes mask for editing
- Selected layer tracked separately
- Loading states for segmentation and editing

### Image Conversion
- All images converted to base64 for API calls
- Masks stored as data URIs in layer objects
- Automatic conversion between formats

### Error Handling
- Try-catch blocks around all API calls
- User-friendly error messages
- Console logging for debugging
- Failed operations show alerts

### Performance
- Segmentation runs automatically on upload
- Editing happens on-demand
- Loading indicators provide feedback
- Async/await for clean async handling

---

## 🎯 **Key Features**

✅ **Automatic Segmentation**: Image automatically segmented on upload  
✅ **Visual Layer Selection**: Tap layer thumbnails to select  
✅ **Intuitive Prompt Input**: Clean modal with suggestions  
✅ **Recursive Editing**: Edit → Get new layers → Edit again  
✅ **Loading States**: Clear feedback during processing  
✅ **Error Handling**: Graceful error management  
✅ **Dark Mode**: Full dark mode support  
✅ **Layer Management**: Show/hide, delete layers  
✅ **Image History**: Undo/redo support maintained  

---

## 🚀 **How to Test**

1. Start Expo dev server: `npx expo start`
2. Upload or capture an image in the app
3. Wait for automatic segmentation
4. Tap the layers button (bottom toolbar)
5. Select a layer from the list
6. Enter an editing prompt (e.g., "make it blue")
7. Tap "Apply Edit"
8. Observe canvas update with new image and layers
9. Select another layer and repeat!

---

## 📝 **Notes**

- The workflow is fully recursive - users can edit infinitely
- Each edit generates fresh layer segmentation
- Original image is preserved in context for undo
- Masks are stored with each layer for precise editing
- API URLs are configurable via environment variables
- All base64 encoding/decoding is handled automatically

---

## 🎉 **Success!**

The complete end-to-end recursive layer-based editing workflow is now implemented and ready to use! 🚀
