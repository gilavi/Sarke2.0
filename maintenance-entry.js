const { Platform } = require('react-native');

if (Platform.OS === 'ios') {
  const { registerRootComponent } = require('expo');
  const { IosMaintenanceScreen } = require('./components/IosMaintenanceScreen');
  registerRootComponent(IosMaintenanceScreen);
} else {
  require('expo-router/entry');
}
