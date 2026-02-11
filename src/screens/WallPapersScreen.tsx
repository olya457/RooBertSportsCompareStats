import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ImageBackground,
  useWindowDimensions,
  Image,
  Pressable,
  Animated,
  Easing,
  Platform,
  FlatList,
  Alert,
  Share,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getTicketsTotal } from '../storage/ticketsStorage';

const bg = require('../assets/bg.png');
const kangaroo = require('../assets/kangaroo_glasses.png');

const WALLPAPERS = [
  { id: 'w1', source: require('../assets/collection_1.png') },
  { id: 'w2', source: require('../assets/collection_2.png') },
  { id: 'w3', source: require('../assets/collection_3.png') },
  { id: 'w4', source: require('../assets/collection_4.png') },
  { id: 'w5', source: require('../assets/collection_5.png') },
  { id: 'w6', source: require('../assets/collection_6.png') },
] as const;

type WallpaperId = (typeof WALLPAPERS)[number]['id'];

const KEY_UNLOCKED_WALLPAPERS = 'tickets_exchange_unlocked_wallpapers_v2';
const KEY_WP_INTRO_SEEN = 'wallpapers_intro_seen_v1';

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

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function Tile({
  item,
  index,
  w,
  h,
  r,
  pad,
  isTiny,
  pillFS,
  pillPadH,
  pillPadV,
  btnH,
  btnFS,
  btnPadH,
  unlockedIds,
  onShare,
  onLockedPress,
}: {
  item: (typeof WALLPAPERS)[number];
  index: number;
  w: number;
  h: number;
  r: number;
  pad: number;
  isTiny: boolean;
  pillFS: number;
  pillPadH: number;
  pillPadV: number;
  btnH: number;
  btnFS: number;
  btnPadH: number;
  unlockedIds: WallpaperId[];
  onShare: (id: WallpaperId) => void;
  onLockedPress: () => void;
}) {
  const unlocked = unlockedIds.includes(item.id);

  const a = useRef(new Animated.Value(0)).current;
  const s = useRef(new Animated.Value(0.985)).current;

  useFocusEffect(
    useCallback(() => {
      a.stopAnimation();
      s.stopAnimation();
      a.setValue(0);
      s.setValue(0.985);

      Animated.parallel([
        Animated.timing(a, {
          toValue: 1,
          duration: 240,
          delay: Math.min(10, index) * 55,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(s, { toValue: 1, useNativeDriver: true, friction: 7, tension: 160 }),
      ]).start();

      return () => {};
    }, [a, index, s])
  );

  const tY = a.interpolate({ inputRange: [0, 1], outputRange: [10, 0] });

  return (
    <Animated.View style={{ width: w, height: h, opacity: a, transform: [{ translateY: tY }, { scale: s }] }}>
      <View
        style={[
          styles.tile,
          {
            borderRadius: r,
            borderColor: unlocked ? 'rgba(243,154,46,0.95)' : 'rgba(255,255,255,0.12)',
            borderWidth: unlocked ? 2 : 1,
            backgroundColor: unlocked ? 'rgba(243,154,46,0.10)' : 'rgba(94, 45, 160, 0.18)',
          },
        ]}
      >
        <Image
          source={item.source}
          style={[
            styles.tileImg,
            {
              borderRadius: r,
              opacity: unlocked ? 1 : 0.55,
              ...(Platform.OS === 'android' ? ({ overflow: 'hidden' } as any) : null),
            },
          ]}
          resizeMode="cover"
        />

        {!unlocked ? <View style={styles.lockDim} /> : null}

        {unlocked ? <View style={[styles.orangeGlow, { borderRadius: r }]} /> : <View style={styles.stroke} />}

        <View style={[styles.pillWrap, { top: pad - (isTiny ? 3 : 5), right: pad - (isTiny ? 3 : 5) }]}>
          <View
            style={[
              styles.pill,
              {
                paddingHorizontal: pillPadH,
                paddingVertical: pillPadV,
                backgroundColor: unlocked ? 'rgba(243,154,46,0.26)' : 'rgba(255,255,255,0.18)',
                borderColor: unlocked ? 'rgba(243,154,46,0.70)' : 'rgba(255,255,255,0.22)',
              },
            ]}
          >
            <Text style={[styles.pillText, { fontSize: pillFS }]}>{unlocked ? 'Unlocked' : 'Locked'}</Text>
          </View>
        </View>

        {unlocked ? (
          <View style={[styles.actionWrap, { bottom: isTiny ? 10 : 12 }]}>
            <Pressable
              onPress={() => onShare(item.id)}
              style={({ pressed }) => [
                styles.shareBtn,
                { height: btnH, paddingHorizontal: btnPadH },
                pressed && { transform: [{ scale: 0.99 }] },
              ]}
            >
              <Text style={[styles.shareText, { fontSize: btnFS }]}>Share</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={onLockedPress} style={StyleSheet.absoluteFillObject} />
        )}
      </View>
    </Animated.View>
  );
}

export default function WallPapersScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const isTiny = height <= 700 || width <= 350;
  const isSmall = height <= 780 || width <= 390;

  const [ticketsTotal, setTicketsTotal] = useState(0);
  const [unlockedWallpapers, setUnlockedWallpapers] = useState<WallpaperId[]>([]);

  const [introVisible, setIntroVisible] = useState(false);
  const introFade = useRef(new Animated.Value(0)).current;
  const introPop = useRef(new Animated.Value(0.985)).current;
  const kFloat = useRef(new Animated.Value(0)).current;

  const introLockRef = useRef(false);

  const ui = useMemo(() => {
    const tabBarH = isTiny ? 98 : isSmall ? 92 : 88;

    const pad = isTiny ? 12 : isSmall ? 14 : 18;
    const title = isTiny ? 20 : isSmall ? 22 : 26;
    const gap = isTiny ? 10 : isSmall ? 12 : 14;

    const maxContentW = Math.min(width, 520);
    const usableW = maxContentW - pad * 2;
    const tileW = Math.floor((usableW - gap) / 2);

    const tileR = isTiny ? 16 : isSmall ? 18 : 24;
    const aspect = isTiny ? 0.90 : isSmall ? 0.98 : 1.05;
    const tileH = Math.round(tileW * aspect);

    const pillFS = isTiny ? 10 : isSmall ? 12 : 13;
    const pillPadH = isTiny ? 10 : isSmall ? 12 : 14;
    const pillPadV = isTiny ? 4 : 6;

    const btnH = isTiny ? 28 : isSmall ? 34 : 36;
    const btnFS = isTiny ? 12 : isSmall ? 13 : 14;
    const btnPadH = isTiny ? 12 : isSmall ? 14 : 18;

    const balanceFS = isTiny ? 12 : isSmall ? 13 : 15;
    const balanceValFS = isTiny ? 15 : isSmall ? 16 : 18;
    const balancePadV = isTiny ? 6 : 8;

    const headerTopPad = isTiny ? 2 : 6;

    const introMaxW = isTiny ? 310 : 340;
    const introH = isTiny ? 146 : 158;
    const introTextFS = isTiny ? 14 : 16;
    const introLineH = isTiny ? 18 : 20;

    const introKangW = isTiny ? 118 : 142;
    const introKangH = isTiny ? 146 : 176;
    const kRight = isTiny ? -6 : -10;
    const kBottom = isTiny ? -18 : -20;

    const gotItW = isTiny ? 150 : 160;
    const gotItH = isTiny ? 42 : 44;
    const gotItFS = isTiny ? 15 : 16;
    const gotItMT = isTiny ? 16 : 22;

    const bottomSpace = Math.max(12, tabBarH + insets.bottom + (isTiny ? 10 : 12));

    const listTopPad = isTiny ? 2 : 6;

    const balancePH = isTiny ? 12 : 14;

    return {
      tabBarH,
      bottomSpace,
      pad,
      title,
      gap,
      tileW,
      tileH,
      tileR,
      pillFS,
      pillPadH,
      pillPadV,
      btnH,
      btnFS,
      btnPadH,
      balanceFS,
      balanceValFS,
      balancePadV,
      headerTopPad,
      introMaxW,
      introH,
      introTextFS,
      introLineH,
      introKangW,
      introKangH,
      kRight,
      kBottom,
      gotItW,
      gotItH,
      gotItFS,
      gotItMT,
      maxContentW,
      listTopPad,
      balancePH,
    };
  }, [insets.bottom, isSmall, isTiny, width]);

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

  const closeIntro = useCallback(async () => {
    await AsyncStorage.setItem(KEY_WP_INTRO_SEEN, '1');
    stopKFloat();
    introFade.stopAnimation();
    introPop.stopAnimation();

    Animated.parallel([
      Animated.timing(introFade, { toValue: 0, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(introPop, { toValue: 0.99, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start(() => setIntroVisible(false));
  }, [introFade, introPop, stopKFloat]);

  const load = useCallback(async () => {
    const t = await getTicketsTotal().catch(() => 0);
    setTicketsTotal(t);

    const unlocked = (await readStringArray(KEY_UNLOCKED_WALLPAPERS)) as WallpaperId[];
    setUnlockedWallpapers(unlocked.filter(Boolean) as WallpaperId[]);

    if (introLockRef.current) return;
    const seen = await AsyncStorage.getItem(KEY_WP_INTRO_SEEN);
    introLockRef.current = true;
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

  const onShare = useCallback(async (id: WallpaperId) => {
    try {
      await Share.share({ message: `Wallpaper: ${id}` });
    } catch {}
  }, []);

  const onLockedPress = useCallback(() => {
    Alert.alert('Locked', 'You need to unlock this wallpaper first.');
  }, []);

  const renderItem = useCallback(
    ({ item, index }: { item: (typeof WALLPAPERS)[number]; index: number }) => (
      <Tile
        item={item}
        index={index}
        w={ui.tileW}
        h={ui.tileH}
        r={ui.tileR}
        pad={ui.pad}
        isTiny={isTiny}
        pillFS={ui.pillFS}
        pillPadH={ui.pillPadH}
        pillPadV={ui.pillPadV}
        btnH={ui.btnH}
        btnFS={ui.btnFS}
        btnPadH={ui.btnPadH}
        unlockedIds={unlockedWallpapers}
        onShare={onShare}
        onLockedPress={onLockedPress}
      />
    ),
    [
      ui.tileW,
      ui.tileH,
      ui.tileR,
      ui.pad,
      ui.pillFS,
      ui.pillPadH,
      ui.pillPadV,
      ui.btnH,
      ui.btnFS,
      ui.btnPadH,
      isTiny,
      unlockedWallpapers,
      onShare,
      onLockedPress,
    ]
  );

  const keyForCols = useMemo(() => `cols2_${ui.tileW}_${ui.tileH}`, [ui.tileH, ui.tileW]);
  const headerTop = clamp(ui.headerTopPad, 0, 10);

  return (
    <ImageBackground source={bg} resizeMode="cover" style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={[styles.content, { paddingHorizontal: ui.pad }]}>
          <View style={[styles.header, { paddingTop: headerTop }]}>
            <Text style={[styles.title, { fontSize: ui.title }]}>Wallpapers</Text>
          </View>

          <View style={{ height: isTiny ? 8 : 10 }} />

          <View
            style={[
              styles.balanceRow,
              {
                paddingVertical: ui.balancePadV,
                paddingHorizontal: ui.balancePH,
                alignSelf: 'center',
                width: '100%',
                maxWidth: ui.maxContentW,
              },
            ]}
          >
            <Text style={[styles.balanceLabel, { fontSize: ui.balanceFS }]}>Tickets</Text>
            <Text style={[styles.balanceValue, { fontSize: ui.balanceValFS }]}>× {ticketsTotal}</Text>
          </View>

          <View style={{ height: isTiny ? 8 : 10 }} />

          <View style={{ flex: 1, alignSelf: 'center', width: '100%', maxWidth: ui.maxContentW }}>
            <FlatList
              data={WALLPAPERS}
              key={keyForCols}
              keyExtractor={(it) => it.id}
              renderItem={renderItem}
              numColumns={2}
              columnWrapperStyle={{ gap: ui.gap }}
              contentContainerStyle={{
                gap: ui.gap,
                paddingTop: ui.listTopPad,
                paddingBottom: ui.bottomSpace,
              }}
              showsVerticalScrollIndicator={false}
              bounces={false}
              overScrollMode="never"
              removeClippedSubviews={Platform.OS === 'android'}
              initialNumToRender={6}
              windowSize={7}
            />
          </View>
        </View>

        {introVisible ? (
          <Animated.View style={[styles.introOverlay, { opacity: introFade }]}>
            <View style={styles.introBackdrop} />

            <Animated.View
              style={[
                styles.introCard,
                {
                  maxWidth: ui.introMaxW,
                  height: ui.introH,
                  transform: [{ scale: introPop }],
                },
              ]}
            >
              <Text style={[styles.introText, { fontSize: ui.introTextFS, lineHeight: ui.introLineH }]}>
                All unlocked wallpapers{'\n'}
                appear here.{'\n'}
                Use Share to send info.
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
                <Image source={kangaroo} style={{ width: ui.introKangW, height: ui.introKangH }} resizeMode="contain" />
              </Animated.View>
            </Animated.View>

            <Pressable
              onPress={closeIntro}
              style={({ pressed }) => [
                styles.gotItBtn,
                { marginTop: ui.gotItMT, width: ui.gotItW, height: ui.gotItH, borderRadius: ui.gotItH / 2 },
                pressed && { transform: [{ scale: 0.99 }] },
              ]}
            >
              <Text style={[styles.gotItText, { fontSize: ui.gotItFS }]}>Got it</Text>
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
  content: { flex: 1 },

  header: { alignItems: 'center', justifyContent: 'center' },
  title: {
    color: 'rgba(255,255,255,0.94)',
    fontWeight: '900',
    letterSpacing: 0.2,
    textAlign: 'center',
  },

  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  balanceLabel: { color: 'rgba(255,255,255,0.78)', fontWeight: '800' },
  balanceValue: { color: '#fff', fontWeight: '900' },

  tile: { flex: 1, overflow: 'hidden', borderWidth: 1 },
  tileImg: { width: '100%', height: '100%' },
  lockDim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.18)' },
  stroke: { ...StyleSheet.absoluteFillObject, borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' },

  orangeGlow: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 2,
    borderColor: 'rgba(243,154,46,0.95)',
    shadowColor: '#F39A2E',
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    ...(Platform.OS === 'android' ? { elevation: 6 } : null),
  },

  pillWrap: { position: 'absolute' },
  pill: { borderRadius: 999, borderWidth: 1 },
  pillText: { color: '#fff', fontWeight: '900' },

  actionWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  shareBtn: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F39A2E',
    ...(Platform.OS === 'ios'
      ? { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 10 } }
      : { elevation: 8 }),
  },
  shareText: { color: '#fff', fontWeight: '900' },

  introOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  introBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.28)' },

  introCard: {
    width: '100%',
    borderRadius: 22,
    backgroundColor: 'rgba(104, 60, 182, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(243,154,46,0.38)',
    paddingLeft: 18,
    paddingRight: 120,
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
