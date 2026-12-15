import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { CustomTabBar } from '../components/common/TabBar';
import { AboutScreen } from '../screens/About/AboutScreen';
import { CallHistoryScreen } from '../screens/CallHistory/CallHistoryScreen';
import { HomeScreen } from '../screens/Home/HomeScreen';
import { OnboardingScreen } from '../screens/Onboarding/OnboardingScreen';
import { RecognitionDemoScreen } from '../screens/RecognitionDemo/RecognitionDemoScreen';
import { SettingsScreen } from '../screens/Settings/SettingsScreen';
import { SignToSpeechCallScreen } from '../screens/SignToSpeechCall/SignToSpeechCallScreen';
import { SpeechToTextCallScreen } from '../screens/SpeechToTextCall/SpeechToTextCallScreen';
import { SplashScreen } from '../screens/Splash/SplashScreen';
import { MainTabParamList, RootStackParamList } from '../types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const MainTabs: React.FC = () => {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false }}
      tabBar={props => (
        <CustomTabBar
          {...props}
          onPressCenterCall={() => props.navigation.getParent()?.navigate('SignToSpeechCall')}
        />
      )}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="History" component={CallHistoryScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
};

export const RootNavigator: React.FC = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{ headerShown: false, animation: 'fade' }}
      >
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen name="SignToSpeechCall" component={SignToSpeechCallScreen} />
        <Stack.Screen name="SpeechToTextCall" component={SpeechToTextCallScreen} />
        <Stack.Screen name="RecognitionDemo" component={RecognitionDemoScreen} />
        <Stack.Screen name="About" component={AboutScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};
