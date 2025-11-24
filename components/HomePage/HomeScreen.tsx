import React, { useEffect, useState } from 'react';
import { View, Button, FlatList, Image, Alert } from 'react-native';
import axios from 'axios';
import PreviousProjects from './PreviousProjects';
import PhotoPicker from './PhotoPicker';
import CameraScreen from './CameraScreen';

const demoData = [
  { id: '1', uri: 'https://placekitten.com/200/200' },
  { id: '2', uri: 'https://placekitten.com/201/200' }
];

export default function HomeScreen() {
  const [projects, setProjects] = useState(demoData);

  // Example function to fetch API projects with Axios
  async function fetchProjects() {
    try {
      const response = await axios.get('https://api.example.com/projects');
      setProjects(response.data);
    } catch (error) {
      Alert.alert('Error', 'Failed to fetch projects');
    }
  }

  useEffect(() => {
    // Uncomment when backend is ready
    // fetchProjects();
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <PreviousProjects projects={projects} />
      <PhotoPicker />
      <CameraScreen />
    </View>
  );
}
