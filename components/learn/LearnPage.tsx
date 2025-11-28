import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

const { width: screenWidth } = Dimensions.get('window');

interface Tutorial {
  id: string;
  title: string;
  description: string;
  duration: string;
  thumbnail: string;
  videoUrl?: string;
}

const tutorials: Tutorial[] = [
  {
    id: '1',
    title: 'Getting Started with Photoshop 2030',
    description: 'Learn the basics of navigating the new interface',
    duration: '5:32',
    thumbnail: 'https://images.unsplash.com/photo-1626785774573-4b799315345d?w=400&h=240&fit=crop',
  },
  {
    id: '2',
    title: 'Advanced Editing Techniques',
    description: 'Master professional photo editing workflows',
    duration: '8:15',
    thumbnail: 'https://images.unsplash.com/photo-1542744094-3a31f272c490?w=400&h=240&fit=crop',
  },
  {
    id: '3',
    title: 'AI-Powered Tools Guide',
    description: 'Discover how to use AI features effectively',
    duration: '6:45',
    thumbnail: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=400&h=240&fit=crop',
  },
  {
    id: '4',
    title: 'Layer Management Mastery',
    description: 'Organize and work with complex layer structures',
    duration: '7:20',
    thumbnail: 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=400&h=240&fit=crop',
  },
  {
    id: '5',
    title: 'Color Correction Fundamentals',
    description: 'Perfect your images with advanced color grading',
    duration: '9:10',
    thumbnail: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400&h=240&fit=crop',
  },
  {
    id: '6',
    title: 'Export and Share Your Work',
    description: 'Learn the best practices for exporting projects',
    duration: '4:55',
    thumbnail: 'https://images.unsplash.com/photo-1551434678-e076c223a692?w=400&h=240&fit=crop',
  },
];

export default function LearnPage() {
  const router = useRouter();

  const handleTutorialPress = (tutorial: Tutorial) => {
    console.log('Opening tutorial:', tutorial.title);
    // TODO: Open video player or tutorial detail page
  };

  const handleDone = () => {
    router.back();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Learn Photoshop 2030</Text>
          <Text style={styles.headerSubtitle}>
            Watch tutorials to master{'\n'}your workflow
          </Text>
        </View>
        <TouchableOpacity onPress={handleDone} style={styles.closeButton}>
          <MaterialIcons name="close" size={24} color="#ffffff" />
        </TouchableOpacity>
      </View>

      {/* Tutorials List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {tutorials.map((tutorial) => (
          <TouchableOpacity
            key={tutorial.id}
            style={styles.tutorialCard}
            onPress={() => handleTutorialPress(tutorial)}
            activeOpacity={0.8}
          >
            <View style={styles.thumbnailContainer}>
              <Image
                source={{ uri: tutorial.thumbnail }}
                style={styles.thumbnail}
                resizeMode="cover"
              />
              <View style={styles.durationBadge}>
                <Text style={styles.durationText}>{tutorial.duration}</Text>
              </View>
              <View style={styles.playIconContainer}>
                <MaterialIcons name="play-circle-filled" size={48} color="rgba(255, 255, 255, 0.9)" />
              </View>
            </View>
            <View style={styles.tutorialInfo}>
              <Text style={styles.tutorialTitle}>{tutorial.title}</Text>
              <Text style={styles.tutorialDescription}>{tutorial.description}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.tutorialCount}>
          {tutorials.length} tutorials{'\n'}available
        </Text>
        {/* <TouchableOpacity style={styles.doneButton} onPress={handleDone}>
          <Text style={styles.doneButtonText}>Done</Text>
        </TouchableOpacity> */}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#999999',
    lineHeight: 20,
  },
  closeButton: {
    padding: 4,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
  },
  tutorialCard: {
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
  },
  thumbnailContainer: {
    width: '100%',
    height: 180,
    position: 'relative',
    backgroundColor: '#1a1a1a',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  durationBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  durationText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  playIconContainer: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -24 }, { translateY: -24 }],
  },
  tutorialInfo: {
    padding: 16,
  },
  tutorialTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 6,
  },
  tutorialDescription: {
    fontSize: 13,
    color: '#999999',
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#2a2a2a',
    backgroundColor: '#1a1a1a',
  },
  tutorialCount: {
    fontSize: 13,
    color: '#999999',
    lineHeight: 18,
  },
  doneButton: {
    backgroundColor: '#31a8ff',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 24,
  },
  doneButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
});

