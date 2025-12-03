# 🧪 Quick Testing Guide - Layer Editing Workflow

## Prerequisites
- Expo server running (`npx expo start`)
- Backend APIs running at `http://10.145.15.245:8001`

## Test Scenario 1: Camera Upload with Layer Editing

### Steps:
1. **Capture Image**
   - Open the app
   - Tap camera button
   - Take a photo
   - Accept the photo

2. **Verify Auto-Segmentation**
   - ✅ You should see "Segmenting image..." loading indicator
   - ✅ Loading disappears after segmentation completes
   - ✅ Image appears on canvas

3. **Open Layers Panel**
   - Tap the layers button (icon on bottom toolbar)
   - ✅ LayersModal opens showing all segmented layers
   - ✅ Each layer has a thumbnail preview
   - ✅ Layer names show as "Layer 1", "Layer 2", etc.

4. **Select Layer for Editing**
   - Tap on any layer thumbnail
   - ✅ LayersModal closes
   - ✅ PromptInputModal opens
   - ✅ Modal shows selected layer name

5. **Enter Editing Prompt**
   - Type: "make it red"
   - OR tap a quick suggestion chip
   - ✅ Character counter shows (e.g., "11/500")
   - Tap "Apply Edit" button

6. **Verify Editing**
   - ✅ "Editing layer..." loading indicator appears
   - ✅ Canvas updates with edited image
   - ✅ Loading disappears

7. **Verify Recursive Loop**
   - Tap layers button again
   - ✅ New layers from edit result are shown
   - Tap another layer
   - Enter new prompt: "add sparkles"
   - ✅ Edit applies successfully
   - ✅ Can repeat infinitely

---

## Test Scenario 2: Image Picker with Layer Editing

### Steps:
1. **Pick Image**
   - Open the app
   - Tap image picker button
   - Select image from gallery

2. **Verify Auto-Segmentation**
   - ✅ "Segmenting image..." loading indicator
   - ✅ Layers are created

3. **Edit Multiple Layers**
   - Open layers panel
   - Select Layer 1 → prompt: "remove background"
   - Wait for result
   - Select Layer 2 → prompt: "make it vintage"
   - Wait for result
   - Select Layer 3 → prompt: "enhance details"
   - ✅ All edits apply successfully

---

## Test Scenario 3: Layer Management

### Steps:
1. Upload an image (auto-segmented)
2. Open LayersModal
3. **Toggle Visibility**
   - Tap eye icon on a layer
   - ✅ Layer visibility toggles
4. **Delete Layer**
   - Tap delete icon
   - ✅ Layer is removed from list
5. **Add Custom Layer**
   - Tap "New Layer" button
   - Select image from picker
   - ✅ New layer added (no mask)

---

## Test Scenario 4: Error Handling

### Steps:
1. **Disconnect Network**
   - Turn off WiFi/mobile data
   - Upload image
   - ✅ Shows error alert "Failed to segment image"

2. **Invalid Prompt**
   - Open PromptInputModal
   - Leave prompt empty
   - ✅ "Apply Edit" button is disabled

3. **Backend Down**
   - Stop backend server
   - Try to edit layer
   - ✅ Shows error alert "Failed to edit layer"

---

## Expected Console Logs

### On Image Upload:
```
📷 Camera image received
💾 Saving camera image as original
🔍 Starting image segmentation...
🔍 Calling SEGMENT_API...
✅ SEGMENT_API returned 3 layers
✅ Segmentation complete: 3 layers created
```

### On Layer Selection:
```
📋 Layer selected: Layer 2
```

### On Prompt Submit:
```
✏️ Starting layer edit with prompt: make it red
✏️ Calling EDIT_API with prompt: make it red
✅ EDIT_API returned edited image with 3 new layers
✅ Edit complete: Image updated with 3 new layers
```

---

## Checklist

### UI Elements
- [ ] Loading indicator shows "Segmenting image..."
- [ ] Loading indicator shows "Editing layer..."
- [ ] LayersModal shows layer thumbnails
- [ ] PromptInputModal has text input
- [ ] PromptInputModal has quick suggestions
- [ ] Character counter shows (X/500)
- [ ] "Apply Edit" button enabled when text exists

### Functionality
- [ ] Auto-segmentation on camera image
- [ ] Auto-segmentation on picked image
- [ ] Layer selection opens PromptInputModal
- [ ] Prompt submission calls EDIT_API
- [ ] Canvas updates with edited image
- [ ] Layers replace with new segmentation
- [ ] Can edit recursively multiple times
- [ ] Layer visibility toggle works
- [ ] Layer deletion works
- [ ] Undo/redo preserved

### Error Handling
- [ ] Network errors show alert
- [ ] Empty prompt disables submit button
- [ ] API errors show user-friendly message
- [ ] Console shows detailed error logs

---

## Troubleshooting

### Problem: Segmentation not triggering
**Solution**: Check console for API errors. Verify backend is running.

### Problem: Layers not showing
**Solution**: Check network tab for SEGMENT_API response. Verify response format.

### Problem: Edit not applying
**Solution**: Verify layer has `maskUri`. Check EDIT_API request payload.

### Problem: Loading stuck
**Solution**: Check backend logs. May be processing timeout.

---

## Success Criteria

✅ Upload image → Auto-segments → Shows layers  
✅ Select layer → Enter prompt → Edit applies  
✅ New layers appear → Can edit again → Recursive loop works  
✅ All loading states show properly  
✅ Errors handled gracefully  
✅ UI is responsive and intuitive  

---

Happy Testing! 🎉
