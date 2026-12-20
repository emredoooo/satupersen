import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'id.satupersen.app',
  appName: 'Satu Persen',
  webDir: 'dist',
  android: {
    backgroundColor: '#0B0F14',
    allowMixedContent: false,
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#22C55E',
    },
  },
};

export default config;
