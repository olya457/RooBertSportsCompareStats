import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ImageBackground,
  Pressable,
  Image,
  Animated,
  Easing,
  useWindowDimensions,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addTickets, getTicketsTotal } from '../storage/ticketsStorage';

const bg = require('../assets/bg.png');
const kangarooGlasses = require('../assets/kangaroo_glasses.png');

const COLLECTIONS = [
  { id: 'w1', source: require('../assets/collection_1.png') },
  { id: 'w2', source: require('../assets/collection_2.png') },
  { id: 'w3', source: require('../assets/collection_3.png') },
  { id: 'w4', source: require('../assets/collection_4.png') },
  { id: 'w5', source: require('../assets/collection_5.png') },
  { id: 'w6', source: require('../assets/collection_6.png') },
] as const;

type CollectionId = (typeof COLLECTIONS)[number]['id'];

const KEY_UNLOCKED_WALLPAPERS = 'tickets_exchange_unlocked_wallpapers_v2';
const COST_PER_RUN = 20;

type UnlockItem = { id: CollectionId; illustration: any; title: string };

function pickRandom<T>(arr: T[]): T | null {
  if (!arr.length) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

async function readStringArray(key: string): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

async function writeStringArray(key: string, value: string[]) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export default function TicketsExchangeScreen() {
  const { width, height } = useWindowDimensions();

  const isTiny = height < 700 || width < 350;
  const isSmall = height < 780 || width < 390;

  const [ticketsTotal, setTicketsTotal] = useState(0);
  const [unlocked, setUnlocked] = useState<CollectionId[]>([]);

  const [spinning, setSpinning] = useState(false);
  const [lastUnlocked, setLastUnlocked] = useState<UnlockItem | null>(null);
  const [selectedShowcase, setSelectedShowcase] = useState<UnlockItem | null>(null);

  const [showIntro, setShowIntro] = useState(false);

  const spin = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const fadeMsg = useRef(new Animated.Value(0)).current;
  const introFade = useRef(new Animated.Value(0)).current;
  const introPop = useRef(new Animated.Value(0.98)).current;
  const kFloat = useRef(new Animated.Value(0)).current;

  const enoughTickets = ticketsTotal >= COST_PER_RUN;

  const locked = useMemo(() => COLLECTIONS.filter((c) => !unlocked.includes(c.id)), [unlocked]);
  const remainingLockedCount = locked.length;

  const eligiblePool = useMemo(() => {
    return locked.map((c) => ({ id: c.id, illustration: c.source, title: 'Unlocked' }));
  }, [locked]);

  const hintText = useMemo(() => {
    if (remainingLockedCount === 0) return 'Everything is unlocked.';
    if (!enoughTickets) return `You need ${COST_PER_RUN} tickets to unlock a surprise.`;
    return `Press the button to unlock 1 random surprise (${remainingLockedCount} left).`;
  }, [enoughTickets, remainingLockedCount]);

  const rotate = useMemo(
    () =>
      spin.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
      }),
    [spin]
  );

  const ui = useMemo(() => {
    const padH = isTiny ? 16 : isSmall ? 18 : 22;

    const hintFont = isTiny ? 14 : isSmall ? 16 : 18;
    const hintLH = isTiny ? 19 : isSmall ? 21 : 22;

    const bigTile = isTiny ? 210 : isSmall ? 236 : 258;
    const bigRadius = isTiny ? 40 : 46;

    const btnH = isTiny ? 54 : isSmall ? 60 : 66;

    const titleFS = isTiny ? 26 : isSmall ? 30 : 34;

    const qSize = isTiny ? 78 : isSmall ? 88 : 96;
    const qRadius = Math.round(qSize / 2);
    const qMark = isTiny ? 54 : isSmall ? 60 : 64;

    const introMaxW = isTiny ? 320 : 360;
    const introH = isTiny ? 160 : 178;
    const introR = isTiny ? 24 : 26;
    const introTextFS = isTiny ? 18 : 20;
    const introTextLH = isTiny ? 22 : 24;

    const kW = isTiny ? 142 : isSmall ? 162 : 172;
    const kH = isTiny ? 172 : isSmall ? 198 : 210;

    const kRight = isTiny ? -6 : -10;
    const kBottom = isTiny ? -18 : -22;

    const gotW = isTiny ? 220 : 250;
    const gotH = isTiny ? 52 : 56;
    const gotFS = isTiny ? 18 : 19;
    const gotMT = isTiny ? 22 : 24;

    const introPadL = isTiny ? 18 : 22;
    const introPadR = isTiny ? 110 : 128;

    const contentPadBottom = isTiny ? 110 : 140;

    return {
      padH,
      hintFont,
      hintLH,
      bigTile,
      bigRadius,
      btnH,
      titleFS,
      qSize,
      qRadius,
      qMark,
      introMaxW,
      introH,
      introR,
      introTextFS,
      introTextLH,
      kW,
      kH,
      kRight,
      kBottom,
      gotW,
      gotH,
      gotFS,
      gotMT,
      introPadL,
      introPadR,
      contentPadBottom,
    };
  }, [isSmall, isTiny]);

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

  const openIntroEveryTime = useCallback(() => {
    setShowIntro(true);
    introFade.stopAnimation();
    introPop.stopAnimation();
    introFade.setValue(0);
    introPop.setValue(0.98);

    Animated.parallel([
      Animated.timing(introFade, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(introPop, { toValue: 1, useNativeDriver: true, friction: 7, tension: 160 }),
    ]).start(() => {
      startKFloat();
    });
  }, [introFade, introPop, startKFloat]);

  const closeIntro = useCallback(() => {
    stopKFloat();
    introFade.stopAnimation();
    introPop.stopAnimation();

    Animated.parallel([
      Animated.timing(introFade, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(introPop, {
        toValue: 0.985,
        duration: 180,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => setShowIntro(false));
  }, [introFade, introPop, stopKFloat]);

  const load = useCallback(async () => {
    const t = await getTicketsTotal().catch(() => 0);
    setTicketsTotal(t);

    const arr = (await readStringArray(KEY_UNLOCKED_WALLPAPERS)) as CollectionId[];
    setUnlocked(arr.filter(Boolean) as CollectionId[]);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      openIntroEveryTime();

      return () => {
        stopKFloat();
        introFade.stopAnimation();
        introPop.stopAnimation();
        setShowIntro(false);
        introFade.setValue(0);
        introPop.setValue(0.98);
        kFloat.setValue(0);
      };
    }, [load, openIntroEveryTime, introFade, introPop, stopKFloat, kFloat])
  );

  const playUnlockAnim = useCallback(() => {
    pop.setValue(0.96);
    fadeMsg.setValue(0);

    Animated.parallel([
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 7, tension: 170 }),
      Animated.timing(fadeMsg, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [fadeMsg, pop]);

  const runRandomizer = useCallback(async () => {
    if (spinning) return;
    if (!enoughTickets) return;
    if (remainingLockedCount === 0) return;

    setSpinning(true);
    setLastUnlocked(null);
    setSelectedShowcase(null);
    fadeMsg.setValue(0);

    spin.setValue(0);
    Animated.timing(spin, {
      toValue: 1,
      duration: 950,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    const newTotal = await addTickets(-COST_PER_RUN)
      .then((x) => x)
      .catch(() => ticketsTotal - COST_PER_RUN);
    setTicketsTotal(newTotal);

    const chosen = pickRandom(eligiblePool);

    setTimeout(async () => {
      if (!chosen) {
        setSpinning(false);
        return;
      }

      const next = Array.from(new Set([...unlocked, chosen.id])) as CollectionId[];
      setUnlocked(next);
      await writeStringArray(KEY_UNLOCKED_WALLPAPERS, next);

      setLastUnlocked(chosen);
      setSelectedShowcase(chosen);

      playUnlockAnim();
      setSpinning(false);
    }, 980);
  }, [
    spinning,
    enoughTickets,
    remainingLockedCount,
    fadeMsg,
    spin,
    ticketsTotal,
    eligiblePool,
    unlocked,
    playUnlockAnim,
  ]);

  const buttonDisabled = !enoughTickets || spinning || remainingLockedCount === 0;

  const kTranslateY = useMemo(() => {
    return kFloat.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  }, [kFloat]);

  return (
    <ImageBackground source={bg} resizeMode="cover" style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: ui.contentPadBottom }}
          bounces={false}
          overScrollMode="never"
        >
          <View style={{ paddingHorizontal: ui.padH }}>
            <View style={{ height: isTiny ? 10 : 14 }} />

            <View style={styles.ticketsCenter}>
              <Text style={styles.ticketEmoji}>🎟️</Text>
              <Text style={styles.ticketCount}>× {ticketsTotal}</Text>
            </View>

            <View style={{ height: isTiny ? 12 : 18 }} />

            <Text style={[styles.hint, { fontSize: ui.hintFont, lineHeight: ui.hintLH }]}>{hintText}</Text>

            <View style={{ height: isTiny ? 12 : 18 }} />

            <View style={{ height: 26, justifyContent: 'center' }}>
              {lastUnlocked ? (
                <Animated.Text style={[styles.unlockedText, { opacity: fadeMsg }]}>New unlock received!</Animated.Text>
              ) : (
                <Text style={styles.unlockedPlaceholder}> </Text>
              )}
            </View>

            <View style={{ height: isTiny ? 10 : 16 }} />

            <View style={{ alignItems: 'center' }}>
              <View style={{ width: ui.bigTile, height: ui.bigTile }}>
                <View
                  style={[
                    styles.tileUnderlay,
                    { width: ui.bigTile, height: ui.bigTile, borderRadius: ui.bigRadius + 6 },
                  ]}
                />
                <Animated.View
                  style={[
                    styles.mainTile,
                    {
                      width: ui.bigTile,
                      height: ui.bigTile,
                      borderRadius: ui.bigRadius,
                      transform: [{ scale: pop }],
                    },
                  ]}
                >
                  {spinning ? (
                    <Animated.View style={{ transform: [{ rotate }] }}>
                      <View style={styles.qWrap}>
                        <View style={[styles.qCircle, { width: ui.qSize, height: ui.qSize, borderRadius: ui.qRadius }]}>
                          <Text style={[styles.qMark, { fontSize: ui.qMark }]}>?</Text>
                        </View>
                      </View>
                    </Animated.View>
                  ) : selectedShowcase ? (
                    <View style={styles.unlockedTileInner}>
                      <Image source={selectedShowcase.illustration} style={styles.unlockedImg} resizeMode="contain" />
                    </View>
                  ) : (
                    <View style={styles.qWrap}>
                      <View style={[styles.qCircle, { width: ui.qSize, height: ui.qSize, borderRadius: ui.qRadius }]}>
                        <Text style={[styles.qMark, { fontSize: ui.qMark }]}>?</Text>
                      </View>
                    </View>
                  )}
                </Animated.View>
              </View>

              <View style={{ height: isTiny ? 10 : 14 }} />
              <Text style={[styles.randomizerTitle, { fontSize: ui.titleFS }]}>Randomizer</Text>

              <View style={{ height: isTiny ? 14 : 22 }} />

              <Pressable
                onPress={runRandomizer}
                disabled={buttonDisabled}
                style={({ pressed }) => [
                  styles.bigButton,
                  { height: ui.btnH },
                  buttonDisabled && styles.bigButtonDisabled,
                  pressed && !buttonDisabled && { transform: [{ scale: 0.992 }] },
                ]}
              >
                <Text style={[styles.bigButtonText, isTiny && { fontSize: 18 }, buttonDisabled && { opacity: 0.55 }]}>
                  Unlock
                </Text>
              </Pressable>
            </View>

            <View style={{ height: isTiny ? 22 : 36 }} />
          </View>
        </ScrollView>

        {showIntro ? (
          <Animated.View style={[styles.introOverlay, { opacity: introFade }]}>
            <View style={styles.introBackdrop} />

            <Animated.View
              style={[
                styles.introCard,
                {
                  maxWidth: ui.introMaxW,
                  height: ui.introH,
                  borderRadius: ui.introR,
                  paddingLeft: ui.introPadL,
                  paddingRight: ui.introPadR,
                  transform: [{ scale: introPop }],
                },
              ]}
            >
              <Text style={[styles.introText, { fontSize: ui.introTextFS, lineHeight: ui.introTextLH }]}>
                Use your tickets to{'\n'}
                unlock surprises and{'\n'}
                discover new content.
              </Text>

              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  right: ui.kRight,
                  bottom: ui.kBottom,
                  transform: [{ translateY: kTranslateY }],
                }}
              >
                <Image
                  source={kangarooGlasses}
                  style={{
                    width: ui.kW,
                    height: ui.kH,
                  }}
                  resizeMode="contain"
                />
              </Animated.View>
            </Animated.View>

            <Pressable
              onPress={closeIntro}
              style={({ pressed }) => [
                styles.gotItBtn,
                {
                  marginTop: ui.gotMT,
                  width: ui.gotW,
                  height: ui.gotH,
                  borderRadius: ui.gotH / 2,
                },
                pressed && { transform: [{ scale: 0.99 }] },
              ]}
            >
              <Text style={[styles.gotItText, { fontSize: ui.gotFS }]}>Got it</Text>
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
  ticketCount: { color: '#fff', fontWeight: '900', fontSize: 22, letterSpacing: 0.2 },

  hint: { textAlign: 'center', color: 'rgba(255,255,255,0.72)', fontWeight: '700' },

  unlockedText: { textAlign: 'center', color: '#fff', fontWeight: '900', fontSize: 18 },
  unlockedPlaceholder: { height: 20 },

  tileUnderlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    backgroundColor: 'rgba(0,0,0,0.42)',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.35)',
  },

  mainTile: {
    position: 'absolute',
    left: 0,
    top: 0,
    backgroundColor: 'rgba(110, 70, 210, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(255, 170, 90, 0.35)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },

  qWrap: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  qCircle: { backgroundColor: '#F39A2E', alignItems: 'center', justifyContent: 'center' },
  qMark: { color: '#2B1E56', fontWeight: '900', marginTop: -2 },

  unlockedTileInner: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  unlockedImg: { width: '92%', height: '92%' },

  randomizerTitle: { color: '#fff', fontWeight: '900', letterSpacing: 0.2 },

  bigButton: {
    width: '100%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F39A2E',
    ...(Platform.OS === 'ios'
      ? { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 10 } }
      : { elevation: 10 }),
  },
  bigButtonDisabled: { backgroundColor: '#8A5A38', opacity: 0.7 },
  bigButtonText: { color: '#fff', fontWeight: '900', fontSize: 20 },

  introOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  introBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.34)' },

  introCard: {
    width: '100%',
    backgroundColor: 'rgba(104, 60, 182, 0.90)',
    borderWidth: 1,
    borderColor: 'rgba(243,154,46,0.38)',
    justifyContent: 'center',
    overflow: 'visible',
  },
  introText: { color: '#fff', fontWeight: '800' },

  gotItBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F39A2E',
    ...(Platform.OS === 'ios'
      ? { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 10 } }
      : { elevation: 10 }),
  },
  gotItText: { color: '#fff', fontWeight: '900' },
});
