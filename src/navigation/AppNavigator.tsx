import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { LoginScreen } from '../screens/LoginScreen';
import { ImageEditorScreen } from '../screens/ImageEditorScreen';
import { theme } from '../theme';

export type RootStackParamList = {
  Login: undefined;
  Editor: { token: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export const AppNavigator = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
          animation: 'fade_from_bottom',
        }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Editor" component={ImageEditorScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};
