import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ImageBackground,
  Image,
  Animated,
  Easing,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

const bg = require('../assets/bg.png');
const on1 = require('../assets/on_1.png');
const on2 = require('../assets/on_2.png');
const on3 = require('../assets/on_3.png');
const on4 = require('../assets/on_4.png');

type Page = { image: any; title: string; desc: string; cta: string };

const PAGES: Page[] = [
  { image: on1, title: "Hi, I’m RooBert", desc: "I’ll guide you through sports using\nsimple and fun comparisons.", cta: 'Next' },
  { image: on2, title: 'Compare Athletes', desc: 'Choose between two athletes and\ndiscover who is taller, faster, or has\nbetter stats based on real data.', cta: 'Next' },
  { image: on3, title: 'Earn Tickets', desc: 'Answer correctly to collect tickets.\nBuild streaks and unlock more\nopportunities as you play.', cta: 'Next' },
  { image: on4, title: 'Unlock Wallpapers', desc: 'Use your tickets to unlock wallpapers\nand personalize your phone screen.', cta: 'Begin' },
];

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

export default function OnboardingScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const isTiny = height < 700 || width < 360;
  const isSmall = height < 780 || width < 390;

  const [index, setIndex] = useState(0);
  const page = useMemo(() => PAGES[index], [index]);

  const fade = useRef(new Animated.Value(1)).current;
  const imgY = useRef(new Animated.Value(0)).current;
  const cardY = useRef(new Animated.Value(0)).current;
  const cardS = useRef(new Animated.Value(1)).current;

  const dots = useRef(PAGES.map(() => new Animated.Value(0))).current;

  const ui = useMemo(() => {
    const padH = isTiny ? 14 : isSmall ? 16 : 18;

    const heroW = Math.min(520, width - padH * 2);
    const heroH = isTiny ? Math.min(340, height * 0.50) : isSmall ? Math.min(420, height * 0.56) : Math.min(540, height * 0.62);

    const bottomPad = isTiny ? 10 : isSmall ? 14 : 18;

    const cardR = isTiny ? 16 : isSmall ? 18 : 20;
    const cardPH = isTiny ? 14 : isSmall ? 16 : 18;
    const cardPT = isTiny ? 12 : isSmall ? 14 : 16;
    const cardPB = isTiny ? 14 : isSmall ? 16 : 18;

    const titleFS = isTiny ? 17 : isSmall ? 18 : 20;
    const descFS = isTiny ? 11.5 : isSmall ? 12 : 13;
    const descLH = isTiny ? 17 : isSmall ? 18 : 19;
    const descMT = isTiny ? 7 : isSmall ? 8 : 10;

    const btnH = isTiny ? 36 : 38;
    const btnFS = isTiny ? 13 : 13;
    const btnMinW = isTiny ? 150 : 160;
    const btnPadH = isTiny ? 18 : 22;

    const dotsMT = isTiny ? 10 : 12;
    const dot = isTiny ? 8 : 9;
    const dotGap = isTiny ? 8 : 10;

    const bottomFromSafe = Math.max(12, insets.bottom + 12) + (isTiny ? 26 : 32);

    return {
      padH,
      heroW,
      heroH,
      bottomPad,
      cardR,
      cardPH,
      cardPT,
      cardPB,
      titleFS,
      descFS,
      descLH,
      descMT,
      btnH,
      btnFS,
      btnMinW,
      btnPadH,
      dotsMT,
      dot,
      dotGap,
      bottomFromSafe,
    };
  }, [height, insets.bottom, isSmall, isTiny, width]);

  const animateToIndex = useCallback(
    (nextIdx: number) => {
      fade.stopAnimation();
      imgY.stopAnimation();
      cardY.stopAnimation();
      cardS.stopAnimation();

      fade.setValue(0);
      imgY.setValue(18);
      cardY.setValue(14);
      cardS.setValue(0.985);

      dots.forEach((v, i) => {
        v.stopAnimation();
        v.setValue(i === nextIdx ? 1 : 0);
      });

      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 240, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(imgY, { toValue: 0, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(cardY, { toValue: 0, duration: 280, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(cardS, { toValue: 1, useNativeDriver: true, friction: 7, tension: 170 }),
      ]).start();
    },
    [cardS, cardY, dots, fade, imgY]
  );

  React.useEffect(() => {
    animateToIndex(0);
  }, [animateToIndex]);

  const goNext = useCallback(() => {
    if (index < PAGES.length - 1) {
      Animated.timing(fade, { toValue: 0, duration: 140, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(
        () => {
          const next = index + 1;
          setIndex(next);
          requestAnimationFrame(() => animateToIndex(next));
        }
      );
      return;
    }
    navigation.replace('MainTabs');
  }, [animateToIndex, fade, index, navigation]);

  const heroLift = useMemo(() => {
    const lift = isTiny ? -18 : isSmall ? -22 : -26;
    return lift;
  }, [isSmall, isTiny]);

  const dotFillFor = useCallback(
    (i: number) => {
      const t = dots[i];
      const opacity = t.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] });
      const scale = t.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
      const bgc = t.interpolate({
        inputRange: [0, 1],
        outputRange: ['rgba(255,255,255,0.25)', 'rgba(243,154,46,0.95)'],
      });
      const bw = t.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
      const bc = t.interpolate({ inputRange: [0, 1], outputRange: ['rgba(255,255,255,0.22)', 'rgba(243,154,46,1)'] });
      return { opacity, scale, bgc, bw, bc };
    },
    [dots]
  );

  return (
    <ImageBackground source={bg} resizeMode="cover" style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View pointerEvents="none" style={[styles.heroLayer, { paddingHorizontal: ui.padH }]}>
          <Animated.View style={{ opacity: fade, transform: [{ translateY: imgY }, { translateY: heroLift }] }}>
            <Image key={`hero-${index}`} source={page.image} resizeMode="contain" style={{ width: ui.heroW, height: ui.heroH }} />
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.bottomWrap,
            {
              left: ui.padH,
              right: ui.padH,
              bottom: ui.bottomFromSafe,
              opacity: fade,
              transform: [{ translateY: cardY }, { scale: cardS }],
            },
          ]}
        >
          <View
            style={[
              styles.card,
              {
                borderRadius: ui.cardR,
                paddingHorizontal: ui.cardPH,
                paddingTop: ui.cardPT,
                paddingBottom: ui.cardPB,
              },
            ]}
          >
            <Text style={[styles.title, { fontSize: ui.titleFS }]}>{page.title}</Text>

            <Text style={[styles.desc, { fontSize: ui.descFS, lineHeight: ui.descLH, marginTop: ui.descMT }]}>{page.desc}</Text>

            <View style={[styles.dotsRow, { marginTop: ui.dotsMT, gap: ui.dotGap }]}>
              {PAGES.map((_, i) => {
                const s = dotFillFor(i);
                const size = ui.dot;
                const w = i === index ? clamp(size + 10, size + 8, size + 12) : size;
                return (
                  <Animated.View
                    key={`dot-${i}`}
                    style={{
                      width: w,
                      height: size,
                      borderRadius: 999,
                      opacity: s.opacity,
                      transform: [{ scale: s.scale }],
                      backgroundColor: s.bgc as any,
                      borderWidth: s.bw as any,
                      borderColor: s.bc as any,
                    }}
                  />
                );
              })}
            </View>

            <Pressable
              onPress={goNext}
              style={({ pressed }) => [
                styles.btn,
                {
                  height: ui.btnH,
                  minWidth: ui.btnMinW,
                  paddingHorizontal: ui.btnPadH,
                  borderRadius: ui.btnH / 2,
                },
                pressed && { transform: [{ scale: 0.985 }] },
              ]}
            >
              <Text style={[styles.btnText, { fontSize: ui.btnFS }]}>{page.cta}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  safe: { flex: 1 },

  heroLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },

  bottomWrap: {
    position: 'absolute',
    zIndex: 20,
  },

  card: {
    backgroundColor: 'rgba(104, 58, 183, 0.73)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.13)',
  },

  title: { color: '#fff', fontWeight: '800', textAlign: 'center' },

  desc: { color: 'rgba(255,255,255,0.90)', textAlign: 'center' },

  dotsRow: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  btn: {
    marginTop: 14,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F39A2E',
    ...(Platform.OS === 'ios'
      ? { shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } }
      : { elevation: 6 }),
  },

  btnText: { color: '#fff', fontWeight: '800' },
});
