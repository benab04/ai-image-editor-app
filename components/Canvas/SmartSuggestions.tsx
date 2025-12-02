import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import axios from 'axios';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';

// API Base URLs
const ADOBE_API_BASE = process.env.EXPO_PUBLIC_ADOBE_API_BASE || 'https://13.127.190.82.nip.io';
const MIN_REQUEST_INTERVAL = 2000;
const API_TIMEOUT = 420000;

let lastRequestTimes = { suggestions: 0, process: 0 };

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
  rank: number;
  issue: string;
  description: string;
  enhancement_prompt: string;
  confidence: number;
};

type SmartSuggestionsProps = {
  visible: boolean;
  onClose: () => void;
  canvasImageUri: string | null;
  onApplyImage: (imageBase64: string) => void;
  onReadyChange?: (ready: boolean) => void;
};

export default function SmartSuggestions({ visible, onClose, canvasImageUri, onApplyImage }: SmartSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applyingRank, setApplyingRank] = useState<number | null>(null);
  const [hasFetched, setHasFetched] = useState(false);
  const [lastFetchedUri, setLastFetchedUri] = useState<string | null>(null);

  useEffect(() => {
    if (visible && canvasImageUri) {
      // Only fetch if we haven't fetched for this image yet AND not currently loading
      if (!loading && (!hasFetched || lastFetchedUri !== canvasImageUri)) {
        console.log('🆕 New image detected, fetching suggestions');
        fetchSuggestions();
      } else if (hasFetched && lastFetchedUri === canvasImageUri) {
        console.log('✅ Already have suggestions for this image');
      } else if (loading) {
        console.log('⏳ Already loading suggestions, just showing modal');
      }
    }
    // Don't reset state when modal closes - keep suggestions cached
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, canvasImageUri]);

  const fetchSuggestions = async () => {
    if (!canvasImageUri) return;
    console.log('🚀 FETCHING SMART SUGGESTIONS');
    setLoading(true);
    setError(null);

    try {
      checkRateLimit('suggestions');
      const form = new FormData();
      form.append('image', { uri: canvasImageUri, name: 'image.jpg', type: 'image/jpeg' } as any);
      const resp = await axios.post(`${ADOBE_API_BASE}/api/v1/ai/suggestions`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: API_TIMEOUT,
      });

      if (resp.data && resp.data.success && resp.data.data && Array.isArray(resp.data.data.suggestions)) {
        const fetchedSuggestions: SuggestionItem[] = resp.data.data.suggestions;
        setSuggestions(fetchedSuggestions);
        setHasFetched(true);
        setLastFetchedUri(canvasImageUri);
        console.log(`✅ Fetched ${fetchedSuggestions.length} suggestions`);
      } else {
        throw new Error('Invalid response format');
      }
    } catch (err: any) {
      console.error('❌ Failed to fetch suggestions:', err?.message || err);
      setError(err?.message || 'Failed to fetch suggestions');
    } finally {
      setLoading(false);
    }
  };

  const handleApplySuggestion = async (suggestion: SuggestionItem) => {
    if (!canvasImageUri) return;
    setApplyingRank(suggestion.rank);
    setError(null);

    try {
      checkRateLimit('process');
      const form = new FormData();
      form.append('image', { uri: canvasImageUri, name: 'image.jpg', type: 'image/jpeg' } as any);
      form.append('enhancement_prompt', suggestion.enhancement_prompt);
      form.append('rank', suggestion.rank.toString());

      console.log(`🎨 Applying suggestion #${suggestion.rank}`);
      const resp = await axios.post(`${ADOBE_API_BASE}/api/v1/ai/process`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: API_TIMEOUT,
      });

      if (resp.data && resp.data.success && resp.data.data && resp.data.data.processed_image_base64) {
        const imageBase64 = resp.data.data.processed_image_base64;
        // Ensure it's a data URI
        const finalImageUri = imageBase64.startsWith('data:')
          ? imageBase64
          : `data:image/png;base64,${imageBase64}`;
        onApplyImage(finalImageUri);
        setTimeout(() => onClose(), 500);
      } else {
        throw new Error('Invalid process response');
      }
    } catch (err: any) {
      console.error('❌ Apply error:', err?.message || err);
      setError(err?.message || 'Failed to apply suggestion');
      alert(err?.message || 'Failed to apply suggestion');
    } finally {
      setApplyingRank(null);
    }
  };

  const handleDiscardSuggestion = (rank: number) => {
    // Remove from UI but rank value remains unchanged
    // When applying, the original rank from API is used (not modified)
    setSuggestions(prev => prev.filter(s => s.rank !== rank));
    console.log(`🗑️ Dismissed suggestion #${rank}`);
  };

  if (!visible) return null;

  return (
    <>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>
      <View style={styles.panelContainer}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <MaterialIcons name="auto-awesome" size={20} color="#31a8ff" />
            <Text style={styles.headerTitle}>Smart Suggestions</Text>
            {suggestions.length > 0 && !loading && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{suggestions.length}</Text>
              </View>
            )}
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <MaterialIcons name="close" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={styles.contentRow}>
          {loading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator color="#31a8ff" size="large" />
              <Text style={styles.loadingText}>Analyzing image...</Text>
              <Text style={styles.loadingSubtext}>This may take a moment</Text>
            </View>
          )}
          {error && !loading && suggestions.length === 0 && (
            <View style={styles.errorContainer}>
              <MaterialIcons name="error-outline" size={48} color="#ff4444" />
              <Text style={styles.errorText}>Failed to load suggestions</Text>
              <Text style={styles.errorSubtext}>{error}</Text>
              <TouchableOpacity onPress={fetchSuggestions} style={styles.retryButton}>
                <MaterialIcons name="refresh" size={20} color="#fff" />
                <Text style={styles.retryButtonText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          )}
          {!loading && suggestions.length === 0 && !error && (
            <View style={styles.emptyContainer}>
              <MaterialIcons name="lightbulb-outline" size={48} color="#666" />
              <Text style={styles.emptyText}>No suggestions available</Text>
              <Text style={styles.emptySubtext}>Your image looks great!</Text>
            </View>
          )}
          {suggestions.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionsRow}>
              {suggestions.map(suggestion => {
                const isApplying = applyingRank === suggestion.rank;
                const isAnyApplying = applyingRank !== null;
                return (
                  <View key={suggestion.rank} style={styles.suggestionCard}>
                    <Text style={styles.issueText} numberOfLines={2}>{suggestion.issue}</Text>
                    <Text style={styles.descriptionText} numberOfLines={3}>{suggestion.description}</Text>
                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        onPress={() => handleDiscardSuggestion(suggestion.rank)}
                        disabled={isAnyApplying}
                        style={[styles.discardBtn, isAnyApplying && styles.buttonDisabled]}
                      >
                        <MaterialIcons name="close" size={18} color="#ff4444" />
                        <Text style={styles.discardBtnText}>Discard</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleApplySuggestion(suggestion)}
                        disabled={isAnyApplying}
                        style={[styles.applyBtn, isAnyApplying && styles.buttonDisabled]}
                      >
                        {isApplying ? (
                          <ActivityIndicator color="#fff" size="small" />
                        ) : (
                          <>
                            <MaterialIcons name="check" size={18} color="#fff" />
                            <Text style={styles.applyBtnText}>Apply</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
      </View>
      {applyingRank !== null && (
        <View style={styles.processingOverlay}>
          <View style={styles.processingCard}>
            <ActivityIndicator color="#31a8ff" size="large" />
            <Text style={styles.processingText}>Applying Enhancement...</Text>
            <Text style={styles.processingSubtext}>Please wait</Text>
          </View>
        </View>
      )}
    </>
  );
}

const { width } = Dimensions.get('window');
const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0, 0, 0, 0.5)', zIndex: 39 },
  panelContainer: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#1a1a1c', borderTopLeftRadius: 20, borderTopRightRadius: 20, elevation: 12, maxHeight: '70%', minHeight: 320, paddingBottom: 20, zIndex: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#2a2a2c' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: 0.2 },
  badge: { backgroundColor: '#31a8ff', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2, minWidth: 24, alignItems: 'center' },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  closeButton: { padding: 4 },
  contentRow: { flex: 1, paddingTop: 12 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 40 },
  loadingText: { color: '#fff', fontSize: 16, fontWeight: '600', marginTop: 16 },
  loadingSubtext: { color: '#888', fontSize: 14, marginTop: 4 },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20 },
  errorText: { color: '#fff', fontSize: 16, fontWeight: '600', marginTop: 16 },
  errorSubtext: { color: '#888', fontSize: 14, marginTop: 4, textAlign: 'center' },
  retryButton: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#31a8ff', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10, marginTop: 20 },
  retryButtonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 40 },
  emptyText: { color: '#fff', fontSize: 16, fontWeight: '600', marginTop: 16 },
  emptySubtext: { color: '#888', fontSize: 14, marginTop: 4 },
  suggestionsRow: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 16, paddingVertical: 8 },
  suggestionCard: { width: Math.min(width * 0.75, 320), marginRight: 14, backgroundColor: '#252527', borderRadius: 14, padding: 16, height: 220 },
  rankBadge: { position: 'absolute', top: 12, right: 12, backgroundColor: '#31a8ff', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  rankText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  issueText: { color: '#fff', fontSize: 16, fontWeight: '700', marginBottom: 8, lineHeight: 22, height: 44 },
  descriptionText: { color: '#aaa', fontSize: 14, marginBottom: 16, lineHeight: 20, height: 60 },
  cardActions: { flexDirection: 'row', gap: 10, marginTop: 'auto' },
  discardBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#2a2a2c', paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#ff4444' },
  discardBtnText: { color: '#ff4444', fontWeight: '600', fontSize: 14 },
  applyBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#31a8ff', paddingVertical: 12, borderRadius: 10 },
  applyBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  buttonDisabled: { opacity: 0.5 },
  processingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0, 0, 0, 0.85)', justifyContent: 'center', alignItems: 'center', zIndex: 50 },
  processingCard: { backgroundColor: '#1a1a1c', borderRadius: 20, padding: 32, alignItems: 'center', minWidth: 200 },
  processingText: { color: '#fff', fontSize: 16, fontWeight: '600', marginTop: 16 },
  processingSubtext: { color: '#888', fontSize: 14, marginTop: 4 },
});
