import { requireOptionalNativeModule } from 'expo';
import { StatusBar, StyleSheet, Text, View } from 'react-native';

const splash = requireOptionalNativeModule<{ hide(): void }>('ExpoSplashScreen');

function revealMaintenanceScreen() {
  splash?.hide();
}

export function IosMaintenanceScreen() {
  return (
    <View style={styles.screen} onLayout={revealMaintenanceScreen}>
      <StatusBar barStyle="dark-content" />
      <Text accessibilityRole="header" style={styles.title}>
        მიმდინარეობს ტექნიკური სამუშაოები
      </Text>
      <Text style={styles.message}>
        დასრულებამდე შეგიძლიათ გამოიყენოთ Hubble-ის Android ვერსია.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 28,
  },
  title: {
    color: '#17181a',
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 12,
  },
  message: {
    color: '#44474d',
    fontSize: 16,
    textAlign: 'center',
  },
});
