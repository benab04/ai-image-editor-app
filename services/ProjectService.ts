import AsyncStorage from '@react-native-async-storage/async-storage';
import { cacheDirectory, deleteAsync, EncodingType, getInfoAsync, makeDirectoryAsync, readAsStringAsync, writeAsStringAsync } from 'expo-file-system/legacy';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

const PROJECTS_KEY = '@photos2030_projects_v2';
const PROJECTS_DIR = `${cacheDirectory}projects/`;
const THUMBNAILS_DIR = `${cacheDirectory}thumbnails/`;

/**
 * Normalize file URI to ensure it has the file:// prefix if needed
 * For Android, we don't always add file:// as some versions handle paths differently
 */
function normalizeFileUri(uri: string): string {
  // If it's already a data URI, return as is
  if (uri.startsWith('data:')) {
    return uri;
  }

  // If it already has file:// prefix, return as is
  if (uri.startsWith('file://')) {
    return uri;
  }

  // If it's a cache directory path, ensure file:// prefix
  if (uri.includes(cacheDirectory!) || uri.startsWith('/')) {
    // For Android compatibility, try to use the path directly first
    // If Image component fails to load, it will fallback in getProjects()
    return `file://${uri}`;
  }

  // Otherwise return as is (might be a remote URL)
  return uri;
}

/**
 * Individual edit item within a project
 */
export interface ProjectItem {
  id: string;
  name: string;
  uri: string; // File path to the saved image
  thumbnailUri?: string; // File path to thumbnail for fast loading
  date: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * Project container that holds multiple editable items
 */
export interface Project {
  id: string;
  name: string;
  items: ProjectItem[];
  thumbnailUri?: string; // Thumbnail of the last edited item
  date: string;
  createdAt: number;
  updatedAt: number;
  itemCount: number;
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
  static async generateThumbnail(imageUri: string, itemId: string): Promise<string | null> {
    try {
      console.log('📸 Generating thumbnail for:', imageUri.substring(0, 50));

      // For data URIs, we need to save them as a file first for manipulateAsync to work properly
      let sourceUri = imageUri;
      let tempFileCreated = false;

      if (imageUri.startsWith('data:')) {
        // Save data URI to a temporary file
        const tempPath = `${cacheDirectory}temp_thumb_${Date.now()}.png`;
        const base64Data = imageUri.split(',')[1];
        await writeAsStringAsync(tempPath, base64Data, {
          encoding: EncodingType.Base64,
        });
        sourceUri = tempPath;
        tempFileCreated = true;
      }

      // Create thumbnail (max 300px width, compressed JPEG)
      const result = await manipulateAsync(
        sourceUri,
        [{ resize: { width: 300 } }],
        { compress: 0.7, format: SaveFormat.JPEG }
      );

      // Clean up temp file if created
      if (tempFileCreated) {
        try {
          await deleteAsync(sourceUri, { idempotent: true });
        } catch (cleanupError) {
          console.warn('Failed to cleanup temp thumbnail file:', cleanupError);
        }
      }

      // Normalize thumbnail URI to ensure proper format for React Native Image component
      const thumbnailUri = normalizeFileUri(result.uri);

      console.log('✅ Thumbnail generated:', thumbnailUri.substring(0, 50));
      return thumbnailUri;
    } catch (error) {
      console.error('❌ Error generating thumbnail:', error);
      return null;
    }
  }

  /**
   * Load image data from a stored URI
   * Converts file paths to data URIs for use in the app
   */
  static async loadImageData(uri: string): Promise<string> {
    try {
      console.log('📖 Loading image data from URI:', uri.substring(0, 80));

      // If already a data URI, return as is
      if (uri.startsWith('data:')) {
        console.log('✅ URI is already a data URI');
        return uri;
      }

      // If it's a file path, read and convert to data URI
      if (uri.startsWith('file://') || uri.startsWith(cacheDirectory!)) {
        // Strip file:// prefix if present for readAsStringAsync
        let filePath = uri;
        if (filePath.startsWith('file://')) {
          filePath = filePath.replace('file://', '');
          console.log('📁 Stripped file:// prefix, reading from:', filePath.substring(0, 80));
        }

        const base64Data = await readAsStringAsync(filePath, {
          encoding: EncodingType.Base64,
        });
        console.log('✅ Image data loaded, base64 length:', base64Data.length);
        return `data:image/png;base64,${base64Data}`;
      }

      // Otherwise return as is
      console.log('⚠️ Unknown URI format, returning as-is');
      return uri;
    } catch (error) {
      console.error('❌ Error loading image data from URI:', error);
      throw error;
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
      let projects: Project[] = JSON.parse(projectsJson);

      // console.log(`📂 Loading ${projects.length} project(s) from storage`);

      // Normalize URIs and validate files exist
      const validatedProjects = await Promise.all(
        projects.map(async (p: Project) => {
          console.log(`  📁 Project: ${p.name} (${p.items.length} items)`);

          const validatedItems = await Promise.all(
            (p.items || []).map(async (it) => {
              // Normalize URIs
              let uri = normalizeFileUri(it.uri);
              let thumbnailUri = it.thumbnailUri ? normalizeFileUri(it.thumbnailUri) : undefined;

              // console.log(`    📄 Item: ${it.name}`);
              // console.log(`       URI: ${uri.substring(0, 80)}`);
              // console.log(`       Thumb: ${thumbnailUri?.substring(0, 80) || 'none'}`);

              // Check if files exist, if not remove file:// prefix for Android compatibility
              if (uri.startsWith('file://')) {
                const filePath = uri.replace('file://', '');
                try {
                  const fileInfo = await getInfoAsync(filePath);
                  if (!fileInfo.exists) {
                    console.warn(`    ⚠️ Item file does not exist: ${filePath}`);
                    // Try without file:// prefix (some Android versions need this)
                    uri = filePath;
                  } else {
                    console.log(`    ✅ Item file exists (${fileInfo.size} bytes)`);
                  }
                } catch (error) {
                  console.warn(`    ⚠️ Error checking item file: ${filePath}`, error);
                  // Fallback: try without file:// prefix
                  uri = filePath;
                }
              }

              if (thumbnailUri && thumbnailUri.startsWith('file://')) {
                const thumbPath = thumbnailUri.replace('file://', '');
                try {
                  const thumbInfo = await getInfoAsync(thumbPath);
                  if (!thumbInfo.exists) {
                    console.warn(`    ⚠️ Thumbnail does not exist: ${thumbPath}`);
                    // Fallback to main image
                    thumbnailUri = uri;
                  } else {
                    console.log(`    ✅ Thumbnail exists (${thumbInfo.size} bytes)`);
                  }
                } catch (error) {
                  console.warn(`    ⚠️ Error checking thumbnail: ${thumbPath}`, error);
                  // Fallback to main image
                  thumbnailUri = uri;
                }
              }

              return {
                ...it,
                uri,
                thumbnailUri,
              };
            })
          );

          // Validate project thumbnail
          let projectThumbnail = p.thumbnailUri ? normalizeFileUri(p.thumbnailUri) : undefined;
          if (projectThumbnail && projectThumbnail.startsWith('file://')) {
            const thumbPath = projectThumbnail.replace('file://', '');
            try {
              const thumbInfo = await getInfoAsync(thumbPath);
              if (!thumbInfo.exists) {
                console.warn(`  ⚠️ Project thumbnail does not exist: ${thumbPath}`);
                // Fallback to first item's thumbnail
                projectThumbnail = validatedItems[0]?.thumbnailUri || validatedItems[0]?.uri;
              } else {
                console.log(`  ✅ Project thumbnail exists (${thumbInfo.size} bytes)`);
              }
            } catch (error) {
              console.warn(`  ⚠️ Error checking project thumbnail: ${thumbPath}`, error);
              // Fallback to first item's thumbnail
              projectThumbnail = validatedItems[0]?.thumbnailUri || validatedItems[0]?.uri;
            }
          }

          return {
            ...p,
            items: validatedItems,
            thumbnailUri: projectThumbnail,
          };
        })
      );

      // console.log('✅ Projects loaded and validated');

      // Sort by updatedAt descending (most recent first)
      return validatedProjects.sort((a, b) => b.updatedAt - a.updatedAt);
    } catch (error) {
      console.error('Error loading projects:', error);
      return [];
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
   * Create a new project (folder)
   */
  static async createProject(name: string): Promise<Project | null> {
    try {
      await this.init();

      const now = Date.now();
      const projectId = `project_${now}`;

      const project: Project = {
        id: projectId,
        name: name,
        items: [],
        thumbnailUri: undefined,
        date: new Date(now).toLocaleDateString('en-US', {
          month: '2-digit',
          day: '2-digit',
          year: '2-digit',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        }),
        createdAt: now,
        updatedAt: now,
        itemCount: 0,
      };

      const projects = await this.getProjects();
      projects.unshift(project);
      await AsyncStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));

      return project;
    } catch (error) {
      console.error('Error creating project:', error);
      return null;
    }
  }

  /**
   * Save an item to a project
   */
  static async saveItem(
    projectId: string,
    imageData: string,
    itemName?: string,
    existingItemId?: string
  ): Promise<ProjectItem | null> {
    try {
      await this.init();

      const projects = await this.getProjects();
      const projectIndex = projects.findIndex(p => p.id === projectId);

      if (projectIndex === -1) {
        console.error('Project not found:', projectId);
        return null;
      }

      const project = projects[projectIndex];
      const now = Date.now();
      const itemId = existingItemId || `item_${now}`;
      const name = itemName || `Edit ${project.items.length + 1}`;

      // console.log('💾 Saving item:', name, 'to project:', project.name);

      // Save image to file
      let imageUri: string;
      const filename = `${projectId}_${itemId}.png`;
      const filePath = `${PROJECTS_DIR}${filename}`;

      console.log('📁 Will save to:', filePath);

      if (imageData.startsWith('data:')) {
        const base64Data = imageData.split(',')[1];
        await writeAsStringAsync(filePath, base64Data, {
          encoding: EncodingType.Base64,
        });
        console.log('✅ Data URI saved to file');
      } else if (imageData.startsWith('file://') || imageData.startsWith('/') || imageData.includes('cache')) {
        // Ensure we have file:// prefix for readAsStringAsync
        let sourceFile = imageData;
        if (!sourceFile.startsWith('file://')) {
          sourceFile = `file://${sourceFile}`;
        }

        console.log('📖 Reading from:', sourceFile);

        const base64Data = await readAsStringAsync(sourceFile, {
          encoding: EncodingType.Base64,
        });
        await writeAsStringAsync(filePath, base64Data, {
          encoding: EncodingType.Base64,
        });
        console.log('✅ File copied to project directory');
      } else {
        console.warn('⚠️ Unknown image format, saving as-is:', imageData.substring(0, 50));
      }

      // Verify file was written
      const fileInfo = await getInfoAsync(filePath);
      if (!fileInfo.exists) {
        console.error('❌ File was not created:', filePath);
        return null;
      }

      console.log('✅ File verified, size:', fileInfo.size, 'bytes');

      // Normalize URI - use file:// prefix for React Native Image
      imageUri = `file://${filePath}`;
      console.log('📎 Image URI:', imageUri);

      // Generate thumbnail - ensure it also has file:// prefix
      const thumbnailUri = await this.generateThumbnail(imageUri, itemId);
      console.log('🖼️ Thumbnail URI:', thumbnailUri?.substring(0, 80) || 'null');

      const item: ProjectItem = {
        id: itemId,
        name: name,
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
        createdAt: existingItemId
          ? (project.items.find(i => i.id === existingItemId)?.createdAt || now)
          : now,
        updatedAt: now,
      };

      // Update or add item
      const existingItemIndex = project.items.findIndex(i => i.id === itemId);
      if (existingItemIndex >= 0) {
        project.items[existingItemIndex] = item;
      } else {
        project.items.push(item);
      }

      // Sort items by updatedAt descending
      project.items.sort((a, b) => a.updatedAt - b.updatedAt);

      // Update project metadata
      project.thumbnailUri = project.items[0]?.thumbnailUri; // Latest item's thumbnail
      project.updatedAt = now;
      project.itemCount = project.items.length;
      project.date = new Date(now).toLocaleDateString('en-US', {
        month: '2-digit',
        day: '2-digit',
        year: '2-digit',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });

      console.log('💾 Saving project to AsyncStorage...');
      await AsyncStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
      console.log('✅ Project saved successfully');

      return item;
    } catch (error) {
      console.error('❌ Error saving item:', error);
      return null;
    }
  }

  /**
   * Get all items in a project
   */
  static async getProjectItems(projectId: string): Promise<ProjectItem[]> {
    try {
      const project = await this.getProject(projectId);
      if (!project) return [];
      // Sort by updatedAt descending
      return project.items.sort((a, b) => b.updatedAt - a.updatedAt);
    } catch (error) {
      console.error('Error getting project items:', error);
      return [];
    }
  }

  /**
   * Get a single item from a project
   */
  static async getItem(projectId: string, itemId: string): Promise<ProjectItem | null> {
    try {
      const project = await this.getProject(projectId);
      if (!project) return null;
      return project.items.find(i => i.id === itemId) || null;
    } catch (error) {
      console.error('Error getting item:', error);
      return null;
    }
  }

  /**
   * Delete an item from a project
   */
  static async deleteItem(projectId: string, itemId: string): Promise<boolean> {
    try {
      const projects = await this.getProjects();
      const projectIndex = projects.findIndex(p => p.id === projectId);

      if (projectIndex === -1) return false;

      const project = projects[projectIndex];
      const itemIndex = project.items.findIndex(i => i.id === itemId);

      if (itemIndex === -1) return false;

      const item = project.items[itemIndex];

      // Delete image file
      try {
        await deleteAsync(item.uri, { idempotent: true });
      } catch (e) {
        console.warn('Could not delete item image file:', e);
      }

      // Delete thumbnail
      if (item.thumbnailUri) {
        try {
          await deleteAsync(item.thumbnailUri, { idempotent: true });
        } catch (e) {
          console.warn('Could not delete item thumbnail file:', e);
        }
      }

      // Remove item
      project.items.splice(itemIndex, 1);
      project.itemCount = project.items.length;
      project.updatedAt = Date.now();

      // Update project thumbnail to the latest remaining item
      project.thumbnailUri = project.items[0]?.thumbnailUri;

      await AsyncStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));

      return true;
    } catch (error) {
      console.error('Error deleting item:', error);
      return false;
    }
  }

  /**
   * Rename an item
   */
  static async renameItem(projectId: string, itemId: string, newName: string): Promise<boolean> {
    try {
      const projects = await this.getProjects();
      const project = projects.find(p => p.id === projectId);

      if (!project) return false;

      const item = project.items.find(i => i.id === itemId);
      if (!item) return false;

      item.name = newName;
      item.updatedAt = Date.now();

      await AsyncStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
      return true;
    } catch (error) {
      console.error('Error renaming item:', error);
      return false;
    }
  }

  /**
   * Delete a project and all its items
   */
  static async deleteProject(id: string): Promise<boolean> {
    try {
      const projects = await this.getProjects();
      const projectIndex = projects.findIndex(p => p.id === id);

      if (projectIndex === -1) return false;

      const project = projects[projectIndex];

      // Delete all item files
      for (const item of project.items) {
        try {
          await deleteAsync(item.uri, { idempotent: true });
          if (item.thumbnailUri) {
            await deleteAsync(item.thumbnailUri, { idempotent: true });
          }
        } catch (e) {
          console.warn('Could not delete item files:', e);
        }
      }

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

      if (!project) return false;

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
   * Clear all projects (for debugging/reset)
   */
  static async clearAllProjects(): Promise<void> {
    try {
      const projects = await this.getProjects();

      for (const project of projects) {
        for (const item of project.items) {
          try {
            await deleteAsync(item.uri, { idempotent: true });
            if (item.thumbnailUri) {
              await deleteAsync(item.thumbnailUri, { idempotent: true });
            }
          } catch (e) {
            // Ignore errors
          }
        }
      }

      await AsyncStorage.removeItem(PROJECTS_KEY);
    } catch (error) {
      console.error('Error clearing projects:', error);
    }
  }

  // ============ LEGACY COMPATIBILITY ============
  // These methods maintain backwards compatibility with the old single-level structure

  /**
   * @deprecated Use saveItem instead
   * Legacy method for saving - creates a default project if needed
   */
  static async saveProject(
    imageData: string,
    name?: string,
    existingProjectId?: string,
    existingItemId?: string
  ): Promise<{ project: Project; item: ProjectItem } | null> {
    try {
      let projectId = existingProjectId;

      // If no project specified, create or use "My Edits" default project
      if (!projectId) {
        const projects = await this.getProjects();
        let defaultProject: Project | null = projects.find(p => p.name === 'My Edits') || null;

        if (!defaultProject) {
          defaultProject = await this.createProject('My Edits');
        }

        if (!defaultProject) return null;
        projectId = defaultProject.id;
      }

      const item = await this.saveItem(projectId, imageData, name, existingItemId);
      if (!item) return null;

      const project = await this.getProject(projectId);
      if (!project) return null;

      return { project, item };
    } catch (error) {
      console.error('Error in legacy saveProject:', error);
      return null;
    }
  }
}
