import Ionicons from '@expo/vector-icons/Ionicons';
import * as NavigationBar from 'expo-navigation-bar';
import { Tabs } from 'expo-router';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';

  useEffect(() => {
    // Always set navigation bar to black background
    NavigationBar.setBackgroundColorAsync('#000000');
    NavigationBar.setButtonStyleAsync('light');
  }, []);


  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#31a8ff',
        tabBarInactiveTintColor: '#888',
        tabBarShowLabel: false, // Hide tab labels on mobile
        tabBarStyle: {
          backgroundColor: '#000000', // Always black
          borderTopColor: '#333', // Always dark border
          paddingBottom: 2,
          paddingTop: 2,
          height: 50,
        },
        tabBarLabelStyle: {
          fontSize: 12,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="learn"
        options={{
          title: 'Learn',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'bulb' : 'bulb-outline'} size={24} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
