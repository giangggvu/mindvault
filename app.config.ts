import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Release APKs are built with MINDVAULT_OFFLINE_BUILD=1, which removes the
 * Android INTERNET permission entirely: the diary physically cannot leave the
 * phone. Development builds keep it, because they need to reach Metro.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const offline = process.env.MINDVAULT_OFFLINE_BUILD === '1';
  return {
    ...(config as ExpoConfig),
    android: {
      ...config.android,
      ...(offline ? { blockedPermissions: ['android.permission.INTERNET'] } : {}),
    },
  };
};
