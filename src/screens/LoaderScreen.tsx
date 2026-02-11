import React, { useEffect, useMemo } from 'react';
import {
  StyleSheet,
  ImageBackground,
  Image,
  Platform,
  useWindowDimensions,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Loader'>;

const bg = require('../assets/bg.png');
const logo = require('../assets/logo.png');

export default function LoaderScreen({ navigation }: Props) {
  const { width, height } = useWindowDimensions();
  const isSmall = height < 740 || width < 360;

  useEffect(() => {
    const t = setTimeout(() => {
      navigation.replace('Onboarding');
    }, 5000);

    return () => clearTimeout(t);
  }, [navigation]);

  const html = useMemo(
    () => `
<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        height: 100%;
        width: 100%;
        background: transparent;
      }
      body {
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .loader {
        display: flex;
        justify-content: center;
        align-items: center;
      }

      .bar {
        width: 7px;
        height: 18px;
        margin: 0 9px;
        border-radius: 10px;
        animation: loading_5192 1s ease-in-out infinite;
        background-color: aqua;
      }

      .bar:nth-child(1) { animation-delay: 0.01s; }
      .bar:nth-child(2) { animation-delay: 0.09s; }
      .bar:nth-child(3) { animation-delay: 0.19s; }
      .bar:nth-child(4) { animation-delay: 0.29s; }

      @keyframes loading_5192 {
        0% { transform: scale(1); }
        20% { transform: scale(1, 2.5); }
        40% { transform: scale(1); }
        100% { transform: scale(1); }
      }
    </style>
  </head>

  <body>
    <div class="loader">
      <div class="bar"></div>
      <div class="bar"></div>
      <div class="bar"></div>
      <div class="bar"></div>
    </div>
  </body>
</html>
`,
    []
  );

  return (
    <ImageBackground source={bg} resizeMode="cover" style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.center}>
          <Image
            source={logo}
            resizeMode="contain"
            style={[
              styles.logo,
              isSmall && styles.logoSmall,
            ]}
          />
        </View>

        <View
          style={[
            styles.webWrap,
            { bottom: 30 },
            isSmall && styles.webWrapSmall,
          ]}
          pointerEvents="none"
        >
          <WebView
            originWhitelist={['*']}
            source={{ html }}
            style={styles.web}
            scrollEnabled={false}
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            javaScriptEnabled
            domStorageEnabled
            overScrollMode="never"
            bounces={false}
            automaticallyAdjustContentInsets={false}
            setBuiltInZoomControls={false}
            textZoom={100}
            androidLayerType={Platform.OS === 'android' ? 'hardware' : undefined}
            containerStyle={styles.webContainer}
          />
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  safe: { flex: 1 },

  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },

  logo: {
    width: '82%',
    maxWidth: 460,
    height: 170,
  },

  logoSmall: {
    width: '78%',
    height: 140,
  },

  webWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: 110,
    justifyContent: 'flex-end',
  },

  webWrapSmall: {
    left: 14,
    right: 14,
    height: 95,
  },

  webContainer: {
    backgroundColor: 'transparent',
    borderRadius: 18,
    overflow: 'hidden',
  },

  web: {
    height: '100%',
    width: '100%',
    backgroundColor: 'transparent',
  },
});
