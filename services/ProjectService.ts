import AsyncStorage from '@react-native-async-storage/async-storage';
import { cacheDirectory, writeAsStringAsync, readAsStringAsync, deleteAsync, makeDirectoryAsync, getInfoAsync, EncodingType } from 'expo-file-system/legacy';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

const PROJECTS_KEY = '@photos2030_projects';
const PROJECTS_DIR = `${cacheDirectory}projects/`;
const THUMBNAILS_DIR = `${cacheDirectory}thumbnails/`;

export interface Project {
  id: string;
  name: string;
  uri: string; // File path to the saved image
  thumbnailUri?: string; // File path to thumbnail for fast loading
  date: string;
  createdAt: number;
  updatedAt: number;
}

export class ProjectService {
  /**
   * Initialize the projects and thumbnails directories
   */
  static async init(): Promise<void> {
    try {
      const dirInfo = await getInfoAsync(PROJECTS_DIR);
      if (!dirInfo.exists) {
        await makeDirectoryAsync(PROJECTS_DIR, { intermediates: true });
      }
      const thumbDirInfo = await getInfoAsync(THUMBNAILS_DIR);
      if (!thumbDirInfo.exists) {
        await makeDirectoryAsync(THUMBNAILS_DIR, { intermediates: true });
      }
    } catch (error) {
      console.error('Error initializing projects directory:', error);
    }
  }

  /**
   * Generate a thumbnail from an image
   */
  static async generateThumbnail(imageUri: string, projectId: string): Promise<string | null> {
    try {
      // Create thumbnail (max 300px width, compressed JPEG)
      const result = await manipulateAsync(
        imageUri,
        [{ resize: { width: 300 } }],
        { compress: 0.6, format: SaveFormat.JPEG }
      );
      
      // The manipulator already saves to a file, just use that URI directly
      // It's in the cache directory which is fine for thumbnails
      return result.uri;
    } catch (error) {
      console.error('Error generating thumbnail:', error);
      return null;
    }
  }

  /**
   * Get all saved projects
   */
  static async getProjects(): Promise<Project[]> {
    try {
      const projectsJson = await AsyncStorage.getItem(PROJECTS_KEY);
      if (!projectsJson) {
        return [];
      }
      const projects: Project[] = JSON.parse(projectsJson);
      // Sort by updatedAt descending (most recent first)
      return projects.sort((a, b) => b.updatedAt - a.updatedAt);
    } catch (error) {
      console.error('Error loading projects:', error);
      return [];
    }
  }

  /**
   * Save a new project or update existing
   */
  static async saveProject(
    imageData: string, // Can be base64 data URI or file path
    name?: string,
    existingProjectId?: string
  ): Promise<Project | null> {
    try {
      await this.init();
      
      const now = Date.now();
      const projectId = existingProjectId || `project_${now}`;
      const projectName = name || `Project_${new Date(now).toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })}`;
      
      // Save image to file
      let imageUri: string;
      const filename = `${projectId}.png`;
      const filePath = `${PROJECTS_DIR}${filename}`;
      
      if (imageData.startsWith('data:')) {
        // Base64 data URI - extract and save
        const base64Data = imageData.split(',')[1];
        await writeAsStringAsync(filePath, base64Data, {
          encoding: EncodingType.Base64,
        });
        imageUri = filePath;
      } else if (imageData.startsWith('file://') || imageData.startsWith(cacheDirectory!)) {
        // Already a file path - copy the content
        const base64Data = await readAsStringAsync(imageData, {
          encoding: EncodingType.Base64,
        });
        await writeAsStringAsync(filePath, base64Data, {
          encoding: EncodingType.Base64,
        });
        imageUri = filePath;
      } else {
        // Assume it's already a valid path
        imageUri = imageData;
      }

      // Generate thumbnail for fast loading in project list
      const thumbnailUri = await this.generateThumbnail(imageUri, projectId);

      // Create project object
      const project: Project = {
        id: projectId,
        name: projectName,
        uri: imageUri,
        thumbnailUri: thumbnailUri || undefined,
        date: new Date(now).toLocaleDateString('en-US', {
          month: '2-digit',
          day: '2-digit',
          year: '2-digit',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        }),
        createdAt: existingProjectId ? (await this.getProject(existingProjectId))?.createdAt || now : now,
        updatedAt: now,
      };

      // Get existing projects and update/add
      const projects = await this.getProjects();
      const existingIndex = projects.findIndex(p => p.id === projectId);
      
      if (existingIndex >= 0) {
        projects[existingIndex] = project;
      } else {
        projects.unshift(project);
      }

      // Save to AsyncStorage
      await AsyncStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
      
      return project;
    } catch (error) {
      console.error('Error saving project:', error);
      return null;
    }
  }

  /**
   * Get a single project by ID
   */
  static async getProject(id: string): Promise<Project | null> {
    try {
      const projects = await this.getProjects();
      return projects.find(p => p.id === id) || null;
    } catch (error) {
      console.error('Error getting project:', error);
      return null;
    }
  }

  /**
   * Delete a project
   */
  static async deleteProject(id: string): Promise<boolean> {
    try {
      const projects = await this.getProjects();
      const projectIndex = projects.findIndex(p => p.id === id);
      
      if (projectIndex === -1) {
        return false;
      }

      const project = projects[projectIndex];
      
      // Delete the image file
      try {
        await deleteAsync(project.uri, { idempotent: true });
      } catch (e) {
        console.warn('Could not delete project image file:', e);
      }

      // Delete the thumbnail file
      if (project.thumbnailUri) {
        try {
          await deleteAsync(project.thumbnailUri, { idempotent: true });
        } catch (e) {
          console.warn('Could not delete project thumbnail file:', e);
        }
      }

      // Remove from list
      projects.splice(projectIndex, 1);
      await AsyncStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
      
      return true;
    } catch (error) {
      console.error('Error deleting project:', error);
      return false;
    }
  }

  /**
   * Rename a project
   */
  static async renameProject(id: string, newName: string): Promise<boolean> {
    try {
      const projects = await this.getProjects();
      const project = projects.find(p => p.id === id);
      
      if (!project) {
        return false;
      }

      project.name = newName;
      project.updatedAt = Date.now();
      
      await AsyncStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
      return true;
    } catch (error) {
      console.error('Error renaming project:', error);
      return false;
    }
  }

  /**
   * Load project image as base64 data URI
   */
  static async loadProjectImage(project: Project): Promise<string | null> {
    try {
      const fileInfo = await getInfoAsync(project.uri);
      if (!fileInfo.exists) {
        console.warn('Project image file does not exist:', project.uri);
        return null;
      }

      const base64Data = await readAsStringAsync(project.uri, {
        encoding: EncodingType.Base64,
      });
      
      return `data:image/png;base64,${base64Data}`;
    } catch (error) {
      console.error('Error loading project image:', error);
      return null;
    }
  }

  /**
   * Clear all projects (for debugging/reset)
   */
  static async clearAllProjects(): Promise<void> {
    try {
      const projects = await this.getProjects();
      
      // Delete all image files
      for (const project of projects) {
        try {
          await deleteAsync(project.uri, { idempotent: true });
        } catch (e) {
          // Ignore errors
        }
      }

      await AsyncStorage.removeItem(PROJECTS_KEY);
    } catch (error) {
      console.error('Error clearing projects:', error);
    }
  }
}

