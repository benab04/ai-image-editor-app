import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import axios from 'axios';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';

// API Base URLs
const ADOBE_API_BASE = 'https://rohan-iiciitkgp--adobe-unified-backend-lite-fastapi-entrypoint.modal.run';
const REPLICATION_API_BASE = 'https://eshwaroctnob--replication-pipeline-fastapi-app.modal.run';
const MIN_REQUEST_INTERVAL = 2000; // 2 seconds between requests
const API_TIMEOUT = 420000; // 7 minutes

// Rate limiting tracker
let lastRequestTimes = {
  suggestions: 0,
  process: 0,
};

/**
 * Check if enough time has passed since last request
 */
function checkRateLimit(endpoint: 'suggestions' | 'process'): void {
  const now = Date.now();
  const lastTime = lastRequestTimes[endpoint];
  const timeSinceLastRequest = now - lastTime;

  if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
    const waitTime = Math.ceil((MIN_REQUEST_INTERVAL - timeSinceLastRequest) / 1000);
  }

  lastRequestTimes[endpoint] = now;
}

type SuggestionItem = {
  id: string;
  title: string;
  level?: string;
  time?: string;
  category?: string;
  reason?: string;
  type?: string;
};

type SmartSuggestionsProps = {
  visible: boolean;
  onClose: () => void;
  canvasImageUri: string | null; // main canvas image uri
  onApplyImage: (imageBase64: string) => void; // called when processed image returned
  onReadyChange?: (ready: boolean) => void; // inform parent to enable/disable button
};

export default function SmartSuggestions({ visible, onClose, canvasImageUri, onApplyImage, onReadyChange }: SmartSuggestionsProps) {
  const [items, setItems] = useState<SuggestionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null); // Track which suggestion is being applied

  // Track attempts per image - allow one retry on failure
  const [attempts, setAttempts] = useState<number>(0);
  const [lastFetchedUri, setLastFetchedUri] = useState<string | null>(null);

  // When canvas image changes and modal visible, fetch suggestions
  const fetchSuggestions = useCallback(async (imageUri: string) => {
    if (!imageUri) return;

    // console.log('\n🚀 ============ SMART SUGGESTIONS API CALL START ============');
    // console.log('📡 API ENDPOINT: POST /api/v1/ai/suggestions');
    // console.log('📷 Image URI:', imageUri.substring(0, 100) + '...');
    // console.log('⏳ Fetching suggestions data...');

    setLoading(true);
    setError(null);
    onReadyChange && onReadyChange(false);

    try {
      // Check rate limit
      checkRateLimit('suggestions');

      const form = new FormData();
      // API expects multipart/form-data 'image' field per docs
      form.append('image', { uri: imageUri, name: 'image.jpg', type: 'image/jpeg' } as any);

      // console.log('📤 Sending API request...');
      const resp = await axios.post(`${ADOBE_API_BASE}/api/v1/ai/suggestions`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: API_TIMEOUT,
      });

      // console.log('\n✅ ============ API RESPONSE RECEIVED ============');
      // console.log('🔢 Status Code:', resp.status);
      // console.log('📊 Suggestions Count:', resp.data?.suggestions?.length || 0);
      // console.log('\n📦 Full Response Data:');
      // console.log(JSON.stringify(resp.data, null, 2));
      // console.log('\n📋 Individual Suggestions:');
      resp.data?.suggestions?.forEach((s: any, idx: number) => {
        // console.log(`\n   Suggestion #${idx + 1}:`);
        // console.log('   - ID:', s.id);
        // console.log('   - Title:', s.suggestion || s.title);
        // console.log('   - Category:', s.category);
        // console.log('   - Type:', s.type);
        // console.log('   - Rank:', s.rank);
        // console.log('   - Reason:', s.reason);
      });

      if (resp.data && resp.data.suggestions && Array.isArray(resp.data.suggestions)) {
        const parsed: SuggestionItem[] = resp.data.suggestions.map((s: any, idx: number) => ({
          id: s.id?.toString() ?? String(idx),
          title: s.suggestion ?? s.title ?? s.text ?? 'Suggestion',
          level: s.rank || s.category || 'Medium',
          category: s.category || 'retouch',
          reason: s.reason || '',
          type: s.type || 'flux',
        }));
        setItems(parsed);
        setAttempts(0);
        setLastFetchedUri(imageUri);
        // console.log('\n✅ Successfully Parsed', parsed.length, 'suggestions');
        // console.log('📋 Suggestion Titles:');
        // parsed.forEach((s, idx) => console.log(`   ${idx + 1}. ${s.title}`));
        // // console.log('🎉 ============ SMART SUGGESTIONS READY ============\n');
        onReadyChange && onReadyChange(true);
      } else {
        throw new Error('Invalid suggestions response');
      }
    } catch (err: any) {
      // console.log('\n❌ ============ API CALL FAILED ============');
      console.error('Error:', err?.message || err);
      // console.log('============================================\n');
      setError(err?.message || 'Failed to fetch suggestions');
      setAttempts(a => a + 1);
      onReadyChange && onReadyChange(false);
    } finally {
      setLoading(false);
    }
  }, [onReadyChange]);

  // Auto fetch when image changes and different from lastFetchedUri
  // Fetch happens automatically when image loads, not when modal opens
  useEffect(() => {
    // console.log('🔍 SmartSuggestions useEffect triggered:', {
    //   hasImage: !!canvasImageUri,
    //   imageUri: canvasImageUri?.substring(0, 50),
    //   lastFetched: lastFetchedUri?.substring(0, 50),
    //   isSameImage: canvasImageUri === lastFetchedUri,
    //   attempts
    // });

    if (!canvasImageUri) {
      console.log('⚠️ No canvas image URI, skipping suggestions fetch');
      return;
    }

    if (canvasImageUri === lastFetchedUri) {
      console.log('ℹ️ Same image as last fetched');
      // If previous attempt failed and attempts === 1, try one retry
      if (error && attempts === 1) {
        // console.log('🔄 Retrying failed fetch...');
        fetchSuggestions(canvasImageUri);
      }
      return;
    }

    // Reset attempts and fetch automatically when new image is loaded
    // console.log('✨ New image detected, initiating fetch...');
    setAttempts(0);
    fetchSuggestions(canvasImageUri);
  }, [canvasImageUri, lastFetchedUri, fetchSuggestions, error, attempts]);

  // Apply individual suggestion
  const handleApplySuggestion = async (item: SuggestionItem) => {
    if (!canvasImageUri) return;

    setApplyingId(item.id);
    setError(null);

    try {
      // Check rate limit
      checkRateLimit('process');

      const form = new FormData();
      form.append('image', { uri: canvasImageUri, name: 'image.jpg', type: 'image/jpeg' } as any);
      form.append('suggestion_text', item.title);
      form.append('category', item.type || 'flux');

      // console.log('📡 Applying suggestion:', item.title);
      // console.log('   Type (sent as category):', item.type);
      const resp = await axios.post(`${ADOBE_API_BASE}/api/v1/ai/process`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: API_TIMEOUT,
      });

      // console.log('✅ Process API Response:', resp.data);

      if (resp.data && resp.data.image_base64) {
        const imageBase64 = resp.data.image_base64;
        onApplyImage && onApplyImage(imageBase64);
        // Close modal after successful apply
        setTimeout(() => onClose(), 500);
      } else if (resp.data && resp.data.output_image_base64) {
        const imageBase64 = resp.data.output_image_base64;
        onApplyImage && onApplyImage(imageBase64);
        setTimeout(() => onClose(), 500);
      } else {
        throw new Error('Invalid process response');
      }
    } catch (err: any) {
      console.error('❌ Apply suggestion error:', err?.message || err);
      console.error('Full error:', err);
      Alert.alert('Apply failed', err?.message || 'Failed to apply suggestion');
      setError(err?.message || 'Failed to apply suggestion');
    } finally {
      setApplyingId(null);
    }
  };

  if (!visible) return null;

  return (
    <>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>

      <View style={styles.panelContainer}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Smart Suggestions</Text>
          <TouchableOpacity onPress={onClose}>
            <MaterialIcons name="close" size={22} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.contentRow}>
          {loading && (
            <View style={styles.loadingRow}>
              <ActivityIndicator color="#31a8ff" />
              <Text style={{ color: '#fff', marginLeft: 8 }}>{error ? 'Retrying...' : 'Fetching suggestions...'}</Text>
            </View>
          )}

          {error && !loading && (
            <View style={styles.errorRow}>
              <Text style={{ color: '#fff' }}>Error fetching suggestions: {error}</Text>
              <TouchableOpacity onPress={() => {
                if (canvasImageUri) fetchSuggestions(canvasImageUri);
              }} style={styles.retryButton}>
                <Text style={{ color: '#31a8ff' }}>Try again</Text>
              </TouchableOpacity>
            </View>
          )}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionsRow}>
            {items.map(item => {
              const isApplying = applyingId === item.id;
              const isAnyApplying = applyingId !== null;

              return (
                <View key={item.id} style={styles.suggestionCard}>
                  <Text style={styles.suggestionTitle} numberOfLines={2}>{item.title}</Text>
                  {item.reason && (
                    <Text style={styles.suggestionReason} numberOfLines={4}>{item.reason}</Text>
                  )}
                  <TouchableOpacity
                    onPress={() => handleApplySuggestion(item)}
                    disabled={isAnyApplying}
                    style={[styles.applyBtn, isAnyApplying && styles.applyBtnDisabled]}
                  >
                    {isApplying ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text style={styles.applyBtnText}>Apply</Text>
                    )}
                  </TouchableOpacity>
                </View>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </>
  );
}

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
    zIndex: 39,
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  panelContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#1a1a1c',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    elevation: 12,
    height: 280,
    paddingBottom: 16,
    zIndex: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
  },
  headerTitle: { color: '#fff', fontSize: 17, fontWeight: '700', letterSpacing: 0.2 },
  contentRow: { paddingHorizontal: 12 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', padding: 8 },
  errorRow: { padding: 8 },
  retryButton: { marginTop: 6 },
  suggestionsRow: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: 6, paddingRight: 6, paddingTop: 8 },
  suggestionCard: {
    width: Math.min(width * 0.72, 340),
    marginRight: 14,
    backgroundColor: '#252527',
    borderRadius: 14,
    padding: 16,
    paddingBottom: 20,
    height: 160,
  },
  suggestionTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
    lineHeight: 22,
    height: 44,
  },
  suggestionReason: {
    color: '#4db8ff',
    fontSize: 13,
    marginBottom: 14,
    lineHeight: 19,
    height: 38,
  },
  applyBtn: {
    backgroundColor: '#31a8ff',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: 'center',
    minHeight: 40,
    justifyContent: 'center',
  },
  applyBtnDisabled: {
    backgroundColor: '#3a3a3c',
    opacity: 0.6,
  },
  applyBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.3,
  },
  suggestionDot: { width: 10, height: 10, borderRadius: 5, marginBottom: 7, alignSelf: 'flex-start' },
  suggestionMeta: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  suggestionTime: { fontWeight: '400', fontSize: 12, color: '#888' },
});