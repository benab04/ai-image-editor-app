import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TouchableOpacity, useColorScheme, View } from 'react-native';
import { SafeAreaView } from "react-native-safe-area-context";
import AdobeStockModal from '../../components/HomePage/AdobeStockModal';
import CanvasSizeModal from '../../components/HomePage/CanvasSizeModal';
import FloatingPlusButton from '../../components/HomePage/FloatingPlusButton';
import PreviousProjects from '../../components/HomePage/PreviousProjects';
import PermissionModal from '../../components/PermissionModal';
import { useCameraFlow } from '../../contexts/CameraFlowContext';
import { useCanvas } from '../../contexts/CanvasContext';
import { useEditor } from '../../contexts/EditorContext';
import { Project, ProjectService } from '../../services/ProjectService';

export default function HomeScreen() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const colorScheme = useColorScheme();
  const { setCanvasData } = useCanvas();
  const { setEditorMode, clearAllState } = useEditor();
  const { setCameraImage } = useCameraFlow();
  const router = useRouter();
  const [showCanvasSizeModal, setShowCanvasSizeModal] = useState(false);
  const [canvasModalMode, setCanvasModalMode] = useState<'manual' | 'ai'>('ai');
  const [showAdobeStockModal, setShowAdobeStockModal] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);

  // Load projects when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadProjects();
    }, [])
  );

  async function loadProjects() {
    try {
      const savedProjects = await ProjectService.getProjects();
      setProjects(savedProjects);
    } catch (error: any) {
      console.log('Error', 'Failed to load projects: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  }

  const handleDeleteProject = async (projectId: string) => {
    await ProjectService.deleteProject(projectId);
    loadProjects();
  };

  const handleGenerateImage = () => {
    // Clear any previous state
    clearAllState();
    setCanvasModalMode('ai');
    setEditorMode('ai');
    setShowCanvasSizeModal(true);
  };

  const handleNewBlankCanvas = () => {
    // Clear any previous state
    clearAllState();
    setCanvasModalMode('manual');
    setEditorMode('manual');
    setShowCanvasSizeModal(true);
  };

  const handleAdobeStock = () => {
    setShowAdobeStockModal(true);
  };

  async function checkPermissionAndOpenPhotos() {
    const { status } = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (status === 'granted') {
      openImagePicker();
    } else if (status === 'undetermined') {
      setShowPermissionModal(true);
    } else {
      setShowPermissionModal(true);
    }
  }

  async function handleAllowPermission() {
    setShowPermissionModal(false);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status === 'granted') {
      openImagePicker();
    }
  }

  function handleDenyPermission() {
    setShowPermissionModal(false);
  }

  async function openImagePicker() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      Image.getSize(uri, (width, height) => {
        // console.log('📸 PhotoPicker - Actual image dimensions:', width, 'x', height);
        // Set mode to 'manual' for imported photos - they shouldn't have blank canvas background
        setCanvasData('Imported Photo', `${width} x ${height}`, 'manual');
        setCameraImage(uri);
        router.push('/canvas-editor');
      });
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />

      {/* Header with PS logo and top icons */}
      <View style={styles.topBar}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/images/photoshop2030logo.png')}
            style={styles.psLogo}
            resizeMode="contain"
          />
        </View>
        <View style={styles.topRightIcons}>
          <Ionicons name="cloud-outline" size={24} color="#ffffff" style={styles.iconSpacing} />
          <View style={styles.profileIcon}>
            <Text style={styles.profileText}>JD</Text>
          </View>
        </View>
      </View>


      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Let's get started section */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Let&apos;s get started</Text>
        </View>

        <View style={styles.actionButtons}>
          {/* From your photos – keep current Adobe-style icon */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={checkPermissionAndOpenPhotos}
          >
            <View style={styles.iconCircle}>
              <Ionicons name="image-outline" size={28} color="#ffffff" />
            </View>
            <Text style={styles.actionText}>From your{'\n'}photos</Text>
          </TouchableOpacity>

          {/* New blank canvas – outlined doc */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleNewBlankCanvas}
          >
            <View style={styles.iconCircle}>
              <Ionicons name="document-text-outline" size={28} color="#ffffff" />
            </View>
            <Text style={styles.actionText}>New blank{'\n'}canvas</Text>
          </TouchableOpacity>

          {/* Generate an image – outlined sparkles */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleGenerateImage}
          >
            <View style={styles.iconCircle}>
              <Ionicons name="sparkles-outline" size={28} color="#ffffff" />
            </View>
            <Text style={styles.actionText}>Generate{'\n'}an image</Text>
          </TouchableOpacity>

          {/* From Adobe Stock – new icon similar to PSD */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleAdobeStock}
          >
            <View style={styles.iconCircle}>
              <Ionicons name="images-outline" size={28} color="#ffffff" />
            </View>
            <Text style={styles.actionText}>From{'\n'}Adobe Stock</Text>
          </TouchableOpacity>
        </View>

        {/* Previous Projects Section */}
        <View style={styles.projectsSection}>
          <Text style={styles.sectionTitle}>Previous Projects</Text>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#31a8ff" />
            </View>
          ) : (
            <PreviousProjects
              projects={projects}
              onDelete={handleDeleteProject}
              onRefresh={loadProjects}
            />
          )}
        </View>
      </ScrollView>

      {/* Floating Plus Button */}
      <FloatingPlusButton />

      {/* Canvas Size Modal */}
      <CanvasSizeModal
        visible={showCanvasSizeModal}
        onClose={() => setShowCanvasSizeModal(false)}
        mode={canvasModalMode}
      />

      {/* Adobe Stock Modal */}
      <AdobeStockModal
        visible={showAdobeStockModal}
        onClose={() => setShowAdobeStockModal(false)}
      />

      {/* Permission Modal */}
      <PermissionModal
        visible={showPermissionModal}
        onAllow={handleAllowPermission}
        onDeny={handleDenyPermission}
        title="Photos2030 needs permissions for accessing camera. You've already granted permission to another Expo experience. Allow Photos2030 to also use it?"
        message=""
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  logoContainer: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  psLogo: {
    width: 40,
    height: 40,
    borderRadius: 8,
  },
  topRightIcons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconSpacing: {
    marginRight: 15,
  },
  profileIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#31a8ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  scrollContent: {
    paddingBottom: 100,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '600',
    color: '#ffffff',
  },
  actionButtons: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    justifyContent: 'space-between',
    marginBottom: 30,
  },
  actionButton: {
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#2a2a2a',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  actionText: {
    color: '#ffffff',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
  },
  projectsSection: {
    paddingTop: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    paddingHorizontal: 20,
    paddingBottom: 15,
  },
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
});