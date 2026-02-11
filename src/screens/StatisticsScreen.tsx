import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ImageBackground,
  ScrollView,
  useWindowDimensions,
  Pressable,
  Animated,
  Easing,
  Platform,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { getTicketsTotal } from '../storage/ticketsStorage';
import { getCorrectStats } from '../storage/quizStatsStorage';
import { CATEGORIES, type QuizCategoryId } from '../data/quizData';

const bg = require('../assets/bg.png');
const kangaroo = require('../assets/kangaroo_glasses.png');

const KEY_STATS_INTRO_SEEN = 'stats_intro_seen_v1';
const ORANGE = '#F39A2E';

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function maxForCategory(id: QuizCategoryId, title: string) {
  const t = String(title || '').toLowerCase();
  const i = String(id || '').toLowerCase();
  if (i.includes('mixed') || t.includes('mixed') || i.includes('random') || t.includes('random')) return 100;
  return 20;
}

function Firework({ trigger }: { trigger: number }) {
  const anim = useRef(new Animated.Value(0)).current;

  const particles = useMemo(
    () => [
      { x: -26, y: -10, s: 6 },
      { x: -18, y: -22, s: 5 },
      { x: -6, y: -28, s: 4 },
      { x: 10, y: -26, s: 5 },
      { x: 22, y: -18, s: 4 },
      { x: 28, y: -4, s: 6 },
      { x: 22, y: 14, s: 5 },
      { x: 10, y: 24, s: 4 },
      { x: -8, y: 26, s: 5 },
      { x: -22, y: 16, s: 4 },
    ],
    []
  );

  React.useEffect(() => {
    if (!trigger) return;
    anim.stopAnimation();
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [anim, trigger]);

  if (!trigger) return null;

  const opacity = anim.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 0] });
  const scale = anim.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.6, 1.0, 1.15] });

  return (
    <Animated.View pointerEvents="none" style={[styles.fireworkWrap, { opacity, transform: [{ scale }] }]}>
      {particles.map((p, idx) => {
        const tx = anim.interpolate({ inputRange: [0, 1], outputRange: [0, p.x] });
        const ty = anim.interpolate({ inputRange: [0, 1], outputRange: [0, p.y] });
        const ps = anim.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.2, 1, 0.8] });

        return (
          <Animated.View
            key={idx}
            style={[
              styles.particle,
              {
                width: p.s,
                height: p.s,
                borderRadius: p.s / 2,
                transform: [{ translateX: tx }, { translateY: ty }, { scale: ps }],
              },
            ]}
          />
        );
      })}
    </Animated.View>
  );
}

function StatRow({
  title,
  value,
  max,
  pct,
  isTiny,
  isSmall,
  barH,
  titleSize,
  valueSize,
  trigger,
  delay,
}: {
  title: string;
  value: number;
  max: number;
  pct: number;
  isTiny: boolean;
  isSmall: boolean;
  barH: number;
  titleSize: number;
  valueSize: number;
  trigger: number;
  delay: number;
}) {
  const enterA = useRef(new Animated.Value(0)).current;
  const enterY = useRef(new Animated.Value(8)).current;
  const fill = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    enterA.stopAnimation();
    enterY.stopAnimation();
    fill.stopAnimation();

    enterA.setValue(0);
    enterY.setValue(8);
    fill.setValue(0);

    Animated.parallel([
      Animated.timing(enterA, { toValue: 1, duration: 220, delay, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(enterY, { toValue: 0, duration: 260, delay, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(fill, {
        toValue: clamp(pct, 0, 1),
        duration: 520,
        delay: delay + 80,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start();

    return () => {};
  }, [delay, enterA, enterY, fill, pct]);

  const fillW = fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <Animated.View style={{ opacity: enterA, transform: [{ translateY: enterY }] }}>
      <View style={[styles.progressBar, { height: barH, borderRadius: 999 }]}>
        <Animated.View style={[styles.progressFill, { height: barH, borderRadius: 999, width: fillW }]} />
        <View style={styles.progressContent}>
          <Text style={[styles.barTitle, { fontSize: titleSize }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.barValue, { fontSize: valueSize }]}>
            {value}/{max}
          </Text>
        </View>

        {value >= max && max > 0 ? (
          <View style={[styles.fireworkAnchor, { top: isTiny ? 9 : isSmall ? 10 : 11, right: isTiny ? 14 : 18 }]}>
            <Firework trigger={trigger} />
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}

export default function StatisticsScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const isTiny = height <= 700 || width <= 350;
  const isSmall = height <= 760 || width <= 390;

  const [ticketsTotal, setTicketsTotal] = useState(0);
  const [stats, setStats] = useState<Record<QuizCategoryId, number>>({} as Record<QuizCategoryId, number>);

  const [introVisible, setIntroVisible] = useState(false);
  const introFade = useRef(new Animated.Value(0)).current;
  const introPop = useRef(new Animated.Value(0.985)).current;
  const kFloat = useRef(new Animated.Value(0)).current;

  const [fireAt, setFireAt] = useState<Record<string, number>>({});
  const prevCompletedRef = useRef<Record<string, boolean>>({});

  const ui = useMemo(() => {
    const pad = isTiny ? 14 : isSmall ? 16 : 18;

    const barH = isTiny ? 44 : isSmall ? 50 : 54;

    const titleSize = isTiny ? 13 : isSmall ? 14 : 15;
    const valueSize = isTiny ? 15 : isSmall ? 16 : 17;

    const gap = isTiny ? 10 : isSmall ? 12 : 14;

    const topPad = isTiny ? 26 : isSmall ? 30 : 34;
    const ticketsFS = isTiny ? 20 : 22;

    const introMaxW = Math.min(isTiny ? 320 : 360, width - 44);
    const introTextFS = isTiny ? 14 : 16;
    const introLineH = isTiny ? 18 : 20;

    const introPad = isTiny ? 16 : 18;
    const introGap = isTiny ? 12 : 14;

    const kW = isTiny ? 110 : 130;
    const kH = isTiny ? 110 : 130;

    const gotW = isTiny ? 170 : 190;
    const gotH = isTiny ? 42 : 44;
    const gotFS = isTiny ? 15 : 16;
    const gotMT = isTiny ? 16 : 18;

    return {
      pad,
      barH,
      titleSize,
      valueSize,
      gap,
      topPad,
      ticketsFS,
      introMaxW,
      introTextFS,
      introLineH,
      introPad,
      introGap,
      kW,
      kH,
      gotW,
      gotH,
      gotFS,
      gotMT,
    };
  }, [isSmall, isTiny, width]);

  const stopKFloat = useCallback(() => {
    kFloat.stopAnimation();
    kFloat.setValue(0);
  }, [kFloat]);

  const startKFloat = useCallback(() => {
    stopKFloat();
    Animated.loop(
      Animated.sequence([
        Animated.timing(kFloat, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(kFloat, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    ).start();
  }, [kFloat, stopKFloat]);

  const kTranslateY = useMemo(() => kFloat.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }), [kFloat]);

  const showIntro = useCallback(() => {
    setIntroVisible(true);
    introFade.stopAnimation();
    introPop.stopAnimation();
    introFade.setValue(0);
    introPop.setValue(0.985);

    Animated.parallel([
      Animated.timing(introFade, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(introPop, { toValue: 1, useNativeDriver: true, friction: 7, tension: 160 }),
    ]).start(() => startKFloat());
  }, [introFade, introPop, startKFloat]);

  const hideIntro = useCallback(async () => {
    stopKFloat();
    introFade.stopAnimation();
    introPop.stopAnimation();

    Animated.parallel([
      Animated.timing(introFade, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(introPop, { toValue: 0.99, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start(() => setIntroVisible(false));

    await AsyncStorage.setItem(KEY_STATS_INTRO_SEEN, '1');
  }, [introFade, introPop, stopKFloat]);

  const load = useCallback(async () => {
    const t = await getTicketsTotal().catch(() => 0);
    setTicketsTotal(t);

    const s = await getCorrectStats().catch(() => ({} as Record<QuizCategoryId, number>));
    setStats(s);

    const seen = await AsyncStorage.getItem(KEY_STATS_INTRO_SEEN);
    if (!seen) showIntro();
  }, [showIntro]);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        stopKFloat();
        introFade.stopAnimation();
        introPop.stopAnimation();
      };
    }, [introFade, introPop, load, stopKFloat])
  );

  const rows = useMemo(() => {
    return CATEGORIES.map((c) => {
      const raw = Math.max(0, Math.floor(Number((stats as any)[c.id]) || 0));
      const max = maxForCategory(c.id, c.title);
      const value = clamp(raw, 0, max);
      const pct = max > 0 ? value / max : 0;
      return { id: c.id, title: c.title, value, max, pct };
    });
  }, [stats]);

  React.useEffect(() => {
    const nextCompleted: Record<string, boolean> = {};
    const prevCompleted = prevCompletedRef.current;

    for (const r of rows) {
      const done = r.value >= r.max && r.max > 0;
      nextCompleted[String(r.id)] = done;

      const was = !!prevCompleted[String(r.id)];
      if (done && !was) {
        setFireAt((m) => ({ ...m, [String(r.id)]: (m[String(r.id)] || 0) + 1 }));
      }
    }

    if (Object.keys(prevCompleted).length === 0) {
      for (const r of rows) {
        const done = r.value >= r.max && r.max > 0;
        if (done) setFireAt((m) => ({ ...m, [String(r.id)]: (m[String(r.id)] || 0) + 1 }));
      }
    }

    prevCompletedRef.current = nextCompleted;
  }, [rows]);

  const contentBottom = Math.max(16, insets.bottom + 16);
  const minH = height - insets.top - insets.bottom;

  return (
    <ImageBackground source={bg} resizeMode="cover" style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          style={{ flex: 1 }}
          bounces={false}
          overScrollMode="never"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: contentBottom,
            paddingTop: ui.topPad,
            paddingHorizontal: ui.pad,
            minHeight: minH,
          }}
        >
          <View style={styles.ticketsCenter}>
            <Text style={styles.ticketEmoji}>🎟️</Text>
            <Text style={[styles.ticketCount, { fontSize: ui.ticketsFS }]}>× {ticketsTotal}</Text>
          </View>

          <View style={{ height: isTiny ? 12 : 16 }} />

          <View style={{ gap: ui.gap }}>
            {rows.map((r, idx) => {
              const trigger = fireAt[String(r.id)] || 0;
              return (
                <StatRow
                  key={String(r.id)}
                  title={r.title}
                  value={r.value}
                  max={r.max}
                  pct={r.pct}
                  isTiny={isTiny}
                  isSmall={isSmall}
                  barH={ui.barH}
                  titleSize={ui.titleSize}
                  valueSize={ui.valueSize}
                  trigger={trigger}
                  delay={idx * 70}
                />
              );
            })}
          </View>
        </ScrollView>

        {introVisible ? (
          <Animated.View style={[styles.introOverlay, { opacity: introFade }]}>
            <View style={styles.introDim} />

            <Animated.View style={[styles.introCard, { maxWidth: ui.introMaxW, transform: [{ scale: introPop }] }]}>
              <View style={[styles.introInner, { padding: ui.introPad, columnGap: ui.introGap }]}>
                <View style={styles.introTextCol}>
                  <Text style={[styles.introText, { fontSize: ui.introTextFS, lineHeight: ui.introLineH }]}>
                    Track your progress and{'\n'}
                    see how many correct{'\n'}
                    answers you&apos;ve made in{'\n'}
                    each sport.
                  </Text>
                </View>

                <Animated.View style={{ transform: [{ translateY: kTranslateY }] }}>
                  <Image source={kangaroo} style={{ width: ui.kW, height: ui.kH }} resizeMode="contain" />
                </Animated.View>
              </View>
            </Animated.View>

            <Pressable
              onPress={hideIntro}
              style={({ pressed }) => [
                styles.introBtn,
                { marginTop: ui.gotMT, width: ui.gotW, height: ui.gotH, borderRadius: ui.gotH / 2 },
                pressed && { transform: [{ scale: 0.99 }] },
              ]}
            >
              <Text style={[styles.introBtnText, { fontSize: ui.gotFS }]}>Got it</Text>
            </Pressable>
          </Animated.View>
        ) : null}
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  safe: { flex: 1 },

  ticketsCenter: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 10 },
  ticketEmoji: { fontSize: 18 },
  ticketCount: { color: '#fff', fontWeight: '900', letterSpacing: 0.2 },

  progressBar: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'rgba(110, 70, 210, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  progressFill: { position: 'absolute', left: 0, top: 0, backgroundColor: ORANGE },
  progressContent: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  barTitle: { color: 'rgba(255,255,255,0.98)', fontWeight: '900' },
  barValue: { marginTop: 4, color: 'rgba(255,255,255,0.92)', fontWeight: '900' },

  fireworkAnchor: { position: 'absolute', width: 1, height: 1 },
  fireworkWrap: { position: 'absolute', left: 0, top: 0 },
  particle: { position: 'absolute', left: -3, top: -3, backgroundColor: ORANGE, opacity: 0.95 },

  introOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 22 },
  introDim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.62)' },

  introCard: {
    width: '100%',
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: 'rgba(84, 38, 150, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 170, 90, 0.35)',
  },
  introInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  introTextCol: {
    flex: 1,
    justifyContent: 'center',
  },
  introText: {
    color: '#fff',
    fontWeight: '800',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },

  introBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ORANGE,
    ...(Platform.OS === 'ios'
      ? { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 10 } }
      : { elevation: 8 }),
  },
  introBtnText: { color: '#fff', fontWeight: '900' },
});
