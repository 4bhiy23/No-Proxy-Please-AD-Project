import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Attendance, HistoryList, HistoryRecord, TodayRecord } from './attendance';
import type { AppData } from './model';
import { AddStudent, ClassList, Roster } from './roster';
import type { ClassesRoutes, HistoryRoutes } from './routes';
import { DataContext, loadData, persistData } from './storage';
import { Button, colors, Icon, Page, styles, Title, type IconName } from './ui';

const ClassesStack = createNativeStackNavigator<ClassesRoutes>();
const HistoryStack = createNativeStackNavigator<HistoryRoutes>();
const Tabs = createBottomTabNavigator<{ Classes: undefined; History: undefined; Profile: undefined }>();
const teacher = 'Anika Desai';
const tabIcons: Record<'Classes' | 'History' | 'Profile', IconName> = {
  Classes: 'school-outline', History: 'calendar-outline', Profile: 'person-circle-outline',
};
const navigationTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: colors.blue, background: colors.background, text: colors.ink, border: colors.line },
};
const stackOptions: NativeStackNavigationOptions = {
  headerStyle: { backgroundColor: colors.white },
  headerTintColor: colors.ink,
  headerShadowVisible: false,
  headerBackButtonDisplayMode: 'minimal',
  contentStyle: { backgroundColor: colors.background },
};

function ClassesNavigator() {
  return (
    <ClassesStack.Navigator screenOptions={stackOptions}>
      <ClassesStack.Screen name="ClassList" component={ClassList} options={{ headerShown: false }} />
      <ClassesStack.Screen name="Roster" component={Roster} options={{ title: 'Class roster' }} />
      <ClassesStack.Screen name="AddStudent" component={AddStudent} options={{ title: 'Add student', presentation: 'modal' }} />
      <ClassesStack.Screen name="Attendance" component={Attendance} options={{ title: 'Take attendance' }} />
      <ClassesStack.Screen name="TodayRecord" component={TodayRecord} options={{ title: 'Edit attendance' }} />
    </ClassesStack.Navigator>
  );
}

function HistoryNavigator() {
  return (
    <HistoryStack.Navigator screenOptions={stackOptions}>
      <HistoryStack.Screen name="HistoryList" component={HistoryList} options={{ headerShown: false }} />
      <HistoryStack.Screen name="HistoryRecord" component={HistoryRecord} options={{ title: 'Edit attendance' }} />
    </HistoryStack.Navigator>
  );
}

function Profile({ onSignOut }: { onSignOut: () => void }) {
  return (
    <SafeAreaView edges={['top', 'right', 'left']} style={styles.page}>
      <Page>
        <Title title="Profile" />
        <View style={styles.row}>
          <View style={styles.iconTile}><Icon name="person-outline" /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{teacher}</Text>
            <Text style={styles.detail}>Teacher</Text>
          </View>
        </View>
        <Button label="Sign out" icon="log-out-outline" tone="quiet" onPress={onSignOut} />
      </Page>
    </SafeAreaView>
  );
}

function SignIn({ onSignIn }: { onSignIn: () => void }) {
  return (
    <SafeAreaView style={styles.page}>
      <Page style={{ flexGrow: 1, justifyContent: 'center' }}>
        <View style={local.welcome}>
          <View style={local.brandIcon}><Icon name="checkmark-done-outline" color={colors.white} size={35} /></View>
          <Text accessibilityRole="header" style={local.brand}>Roll Call</Text>
          <Text style={local.subtitle}>Classroom attendance</Text>
        </View>
        <View style={styles.row}>
          <View style={styles.iconTile}><Icon name="person-outline" /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{teacher}</Text>
            <Text style={styles.detail}>Demo teacher account</Text>
          </View>
        </View>
        <Button label="Sign in" icon="log-in-outline" onPress={onSignIn} />
      </Page>
    </SafeAreaView>
  );
}

export default function App() {
  const [data, setData] = useState<AppData>();
  const [loadError, setLoadError] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const current = useRef<AppData>(undefined);
  const saving = useRef(false);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      current.current = await loadData();
      setData(current.current);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const commit = useCallback(async (change: (previous: AppData) => AppData) => {
    if (!current.current || saving.current) throw new Error('Another change is being saved. Please try again.');
    saving.current = true;
    try {
      const next = change(current.current);
      await persistData(next);
      current.current = next;
      setData(next);
    } finally {
      saving.current = false;
    }
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      {!data ? (
        <SafeAreaView style={[styles.page, { justifyContent: 'center' }]}>
          {loadError ? (
            <Page style={{ flexGrow: 1, justifyContent: 'center' }}>
              <Title title="Couldn’t load attendance" subtitle="Try opening the saved data again." />
              <Button label="Retry" onPress={() => void load()} />
            </Page>
          ) : <ActivityIndicator color={colors.blue} accessibilityLabel="Loading attendance" />}
        </SafeAreaView>
      ) : !signedIn ? <SignIn onSignIn={() => setSignedIn(true)} /> : (
        <DataContext.Provider value={{ data, commit }}>
          <NavigationContainer theme={navigationTheme}>
            <Tabs.Navigator
              screenOptions={({ route }) => ({
                headerShown: false,
                tabBarIcon: ({ color, size }) => <Icon name={tabIcons[route.name]} color={color} size={size} />,
                tabBarAccessibilityLabel: route.name,
                tabBarActiveTintColor: colors.blue,
                tabBarInactiveTintColor: colors.muted,
                tabBarStyle: { backgroundColor: colors.white, minHeight: 58 },
                tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
              })}
            >
              <Tabs.Screen name="Classes" component={ClassesNavigator} />
              <Tabs.Screen name="History" component={HistoryNavigator} />
              <Tabs.Screen name="Profile">{() => <Profile onSignOut={() => setSignedIn(false)} />}</Tabs.Screen>
            </Tabs.Navigator>
          </NavigationContainer>
        </DataContext.Provider>
      )}
    </SafeAreaProvider>
  );
}

const local = StyleSheet.create({
  welcome: { borderRadius: 20, backgroundColor: colors.navy, padding: 24, gap: 6 },
  brandIcon: {
    width: 58, height: 58, borderRadius: 15, backgroundColor: colors.blue,
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  brand: { color: colors.white, fontSize: 44, fontWeight: '800', letterSpacing: -1.5 },
  subtitle: { color: '#D8E6FC', fontSize: 17 },
});
