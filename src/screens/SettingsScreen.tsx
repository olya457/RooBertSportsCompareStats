import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ImageBackground,
  Pressable,
  Switch,
  useWindowDimensions,
  Animated,
  Easing,
  Platform,
  Share,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

const bg = require('../assets/bg.png');

const KEY_NOTIFICATIONS = 'settings_notifications_v1';
const KEY_VIBRATION = 'settings_vibration_v1';

const RESET_KEYS: string[] = [
  'tickets_total_v1',
  'tickets_total_v2',
  'tickets_exchange_unlocked_wallpapers_v2',
  'tickets_exchange_unlocked_modes_v2',
  'tickets_exchange_intro_seen_v1',
  'wallpapers_intro_seen_v1',
  'stats_intro_seen_v1',
  'quiz_correct_stats_v1',
  'quiz_correct_stats_v2',
  'quiz_stats_correct_v1',
  'quiz_stats_v1',
];

async function readBool(key: string, fallback: boolean) {
  try {
    const v = await AsyncStorage.getItem(key);
    if (v === null) return fallback;
    return v === '1' || v === 'true';
  } catch {
    return fallback;
  }
}

async function writeBool(key: string, value: boolean) {
  try {
    await AsyncStorage.setItem(key, value ? '1' : '0');
  } catch {}
}

async function resetProgress() {
  try {
    await AsyncStorage.multiRemove(RESET_KEYS);
    return true;
  } catch {
    return false;
  }
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const isTiny = height < 700 || width < 350;
  const isSmall = height < 780 || width < 390;

  const [notifications, setNotifications] = useState(true);
  const [vibration, setVibration] = useState(true);

  const [resetVisible, setResetVisible] = useState(false);

  const screenIn = useRef(new Animated.Value(0)).current;
  const screenY = useRef(new Animated.Value(10)).current;

  const fade = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0.96)).current;

  const row1A = useRef(new Animated.Value(0)).current;
  const row2A = useRef(new Animated.Value(0)).current;
  const row3A = useRef(new Animated.Value(0)).current;

  const row1Y = useRef(new Animated.Value(8)).current;
  const row2Y = useRef(new Animated.Value(8)).current;
  const row3Y = useRef(new Animated.Value(8)).current;

  const shareA = useRef(new Animated.Value(0)).current;
  const shareY = useRef(new Animated.Value(10)).current;

  const ui = useMemo(() => {
    const padH = isTiny ? 16 : isSmall ? 18 : 22;

    const titleFS = isTiny ? 18 : isSmall ? 19 : 20;

    const rowH = isTiny ? 52 : isSmall ? 56 : 60;
    const rowFS = isTiny ? 15 : isSmall ? 16 : 17;
    const iconFS = isTiny ? 19 : 20;

    const shareH = isTiny ? 44 : isSmall ? 46 : 48;
    const shareW = Math.min(isTiny ? 260 : isSmall ? 280 : 300, width - padH * 2);
    const shareFS = isTiny ? 14 : 15;

    const shareBottom = Math.max(12, insets.bottom + 12) + (isTiny ? 86 : isSmall ? 96 : 104);

    const modalW = Math.min(420, width - 44);
    const modalR = isTiny ? 18 : 20;

    const btnH = isTiny ? 44 : 46;
    const btnW = Math.floor((modalW - 18 - 18 - 14) / 2);

    const gap = isTiny ? 12 : 14;

    const topPad = isTiny ? 8 : 12;

    const modalTitleFS = isTiny ? 18 : 19;
    const modalTextFS = isTiny ? 14 : 15;

    return {
      padH,
      titleFS,
      rowH,
      rowFS,
      iconFS,
      shareH,
      shareW,
      shareFS,
      shareBottom,
      modalW,
      modalR,
      btnH,
      btnW,
      gap,
      topPad,
      modalTitleFS,
      modalTextFS,
    };
  }, [isTiny, isSmall, width, insets.bottom]);

  const runScreenIn = useCallback(() => {
    screenIn.stopAnimation();
    screenY.stopAnimation();
    row1A.stopAnimation();
    row2A.stopAnimation();
    row3A.stopAnimation();
    row1Y.stopAnimation();
    row2Y.stopAnimation();
    row3Y.stopAnimation();
    shareA.stopAnimation();
    shareY.stopAnimation();

    screenIn.setValue(0);
    screenY.setValue(10);

    row1A.setValue(0);
    row2A.setValue(0);
    row3A.setValue(0);

    row1Y.setValue(10);
    row2Y.setValue(10);
    row3Y.setValue(10);

    shareA.setValue(0);
    shareY.setValue(12);

    Animated.parallel([
      Animated.timing(screenIn, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(screenY, { toValue: 0, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),

      Animated.timing(row1A, { toValue: 1, duration: 220, delay: 40, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(row1Y, { toValue: 0, duration: 260, delay: 40, easing: Easing.out(Easing.quad), useNativeDriver: true }),

      Animated.timing(row2A, { toValue: 1, duration: 220, delay: 90, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(row2Y, { toValue: 0, duration: 260, delay: 90, easing: Easing.out(Easing.quad), useNativeDriver: true }),

      Animated.timing(row3A, { toValue: 1, duration: 220, delay: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(row3Y, { toValue: 0, duration: 260, delay: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),

      Animated.timing(shareA, { toValue: 1, duration: 220, delay: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(shareY, { toValue: 0, duration: 260, delay: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [row1A, row1Y, row2A, row2Y, row3A, row3Y, screenIn, screenY, shareA, shareY]);

  useEffect(() => {
    (async () => {
      const n = await readBool(KEY_NOTIFICATIONS, true);
      const v = await readBool(KEY_VIBRATION, true);
      setNotifications(n);
      setVibration(v);
      requestAnimationFrame(runScreenIn);
    })();
  }, [runScreenIn]);

  const openReset = useCallback(() => {
    setResetVisible(true);
    fade.stopAnimation();
    pop.stopAnimation();
    fade.setValue(0);
    pop.setValue(0.96);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 8, tension: 180 }),
    ]).start();
  }, [fade, pop]);

  const closeReset = useCallback(() => {
    fade.stopAnimation();
    pop.stopAnimation();
    Animated.parallel([
      Animated.timing(fade, { toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(pop, { toValue: 0.985, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start(() => setResetVisible(false));
  }, [fade, pop]);

  const onShare = useCallback(async () => {
    try {
      await Share.share({ message: 'Check out this app!' });
    } catch {}
  }, []);

  const onConfirmReset = useCallback(async () => {
    closeReset();
    const ok = await resetProgress();
    if (ok) Alert.alert('Done', 'Progress has been reset.');
    else Alert.alert('Error', 'Could not reset progress.');
  }, [closeReset]);

  const toggleNotifications = useCallback(async (v: boolean) => {
    setNotifications(v);
    await writeBool(KEY_NOTIFICATIONS, v);
  }, []);

  const toggleVibration = useCallback(async (v: boolean) => {
    setVibration(v);
    await writeBool(KEY_VIBRATION, v);
  }, []);

  return (
    <ImageBackground source={bg} resizeMode="cover" style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <Animated.View style={{ flex: 1, opacity: screenIn, transform: [{ translateY: screenY }] }}>
          <ScrollView
            style={{ flex: 1 }}
            bounces={false}
            overScrollMode="never"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingTop: ui.topPad,
              paddingHorizontal: ui.padH,
              paddingBottom: Math.max(12, insets.bottom + 12) + ui.shareH + (isTiny ? 118 : 134),
            }}
          >
            <Text style={[styles.title, { fontSize: ui.titleFS }]}>Settings</Text>

            <View style={{ height: isTiny ? 16 : 18 }} />

            <Animated.View style={{ opacity: row1A, transform: [{ translateY: row1Y }] }}>
              <View style={[styles.row, { height: ui.rowH }]}>
                <Text style={[styles.rowText, { fontSize: ui.rowFS }]}>Notifications</Text>
                <View style={styles.rowRight}>
                  <Text style={[styles.icon, { fontSize: ui.iconFS }]}>🔔</Text>
                  <Switch
                    value={notifications}
                    onValueChange={toggleNotifications}
                    trackColor={{ false: 'rgba(255,255,255,0.18)', true: 'rgba(243,154,46,0.70)' }}
                    thumbColor={Platform.OS === 'android' ? '#fff' : undefined}
                  />
                </View>
              </View>
            </Animated.View>

            <View style={{ height: ui.gap }} />

            <Animated.View style={{ opacity: row2A, transform: [{ translateY: row2Y }] }}>
              <View style={[styles.row, { height: ui.rowH }]}>
                <Text style={[styles.rowText, { fontSize: ui.rowFS }]}>Vibration</Text>
                <View style={styles.rowRight}>
                  <Text style={[styles.icon, { fontSize: ui.iconFS }]}>📳</Text>
                  <Switch
                    value={vibration}
                    onValueChange={toggleVibration}
                    trackColor={{ false: 'rgba(255,255,255,0.18)', true: 'rgba(243,154,46,0.70)' }}
                    thumbColor={Platform.OS === 'android' ? '#fff' : undefined}
                  />
                </View>
              </View>
            </Animated.View>

            <View style={{ height: ui.gap }} />

            <Animated.View style={{ opacity: row3A, transform: [{ translateY: row3Y }] }}>
              <View style={[styles.row, { height: ui.rowH }]}>
                <Text style={[styles.rowText, { fontSize: ui.rowFS }]}>Reset Progress</Text>
                <Pressable
                  onPress={openReset}
                  style={({ pressed }) => [styles.resetIconBtn, pressed && { transform: [{ scale: 0.98 }] }]}
                >
                  <Text style={[styles.icon, { fontSize: ui.iconFS }]}>↻</Text>
                </Pressable>
              </View>
            </Animated.View>
          </ScrollView>

          <View pointerEvents="box-none" style={StyleSheet.absoluteFillObject}>
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: ui.shareBottom, alignItems: 'center' }}>
              <Animated.View style={{ opacity: shareA, transform: [{ translateY: shareY }] }}>
                <Pressable
                  onPress={onShare}
                  style={({ pressed }) => [
                    styles.shareBtn,
                    { width: ui.shareW, height: ui.shareH, borderRadius: ui.shareH / 2 },
                    pressed && { transform: [{ scale: 0.99 }] },
                  ]}
                >
                  <Text style={[styles.shareText, { fontSize: ui.shareFS }]}>Share App</Text>
                  <Text style={[styles.shareIcon, { fontSize: ui.shareFS + 2 }]}>⤴︎</Text>
                </Pressable>
              </Animated.View>
            </View>
          </View>
        </Animated.View>

        {resetVisible ? (
          <Animated.View style={[styles.modalOverlay, { opacity: fade }]}>
            <Pressable style={styles.modalDim} onPress={closeReset} />

            <Animated.View
              style={[
                styles.modalCard,
                {
                  width: ui.modalW,
                  borderRadius: ui.modalR,
                  transform: [{ scale: pop }],
                },
              ]}
            >
              <Text style={[styles.modalTitle, { fontSize: ui.modalTitleFS }]}>Reset Progress?</Text>
              <Text style={[styles.modalText, { fontSize: ui.modalTextFS }]}>This action can’t be undone.</Text>

              <View style={[styles.modalBtnsRow, { marginTop: isTiny ? 14 : 16 }]}>
                <Pressable
                  onPress={onConfirmReset}
                  style={({ pressed }) => [
                    styles.modalBtn,
                    styles.btnConfirm,
                    { width: ui.btnW, height: ui.btnH, borderRadius: ui.btnH / 2 },
                    pressed && { transform: [{ scale: 0.99 }] },
                  ]}
                >
                  <Text style={styles.modalBtnText}>Confirm</Text>
                </Pressable>

                <Pressable
                  onPress={closeReset}
                  style={({ pressed }) => [
                    styles.modalBtn,
                    styles.btnCancel,
                    { width: ui.btnW, height: ui.btnH, borderRadius: ui.btnH / 2 },
                    pressed && { transform: [{ scale: 0.99 }] },
                  ]}
                >
                  <Text style={styles.modalBtnText}>Cancel</Text>
                </Pressable>
              </View>
            </Animated.View>
          </Animated.View>
        ) : null}
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  safe: { flex: 1 },

  title: {
    alignSelf: 'center',
    color: 'rgba(255,255,255,0.92)',
    fontWeight: '900',
    letterSpacing: 0.2,
  },

  row: {
    width: '100%',
    borderRadius: 20,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowText: { color: 'rgba(255,255,255,0.88)', fontWeight: '800' },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  icon: { color: 'rgba(255,255,255,0.85)' },

  resetIconBtn: {
    width: 48,
    height: 40,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },

  shareBtn: {
    backgroundColor: '#F39A2E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    ...(Platform.OS === 'ios'
      ? { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 10 } }
      : { elevation: 10 }),
  },
  shareText: { color: '#fff', fontWeight: '900' },
  shareIcon: { color: '#fff', fontWeight: '900' },

  modalOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },

  modalDim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.18)' },

  modalCard: {
    backgroundColor: 'rgba(104, 60, 182, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(243,154,46,0.38)',
    paddingHorizontal: 20,
    paddingVertical: 18,
    ...(Platform.OS === 'ios'
      ? { shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 12 } }
      : { elevation: 14 }),
  },

  modalTitle: { color: '#fff', fontWeight: '900', textAlign: 'center' },
  modalText: {
    marginTop: 8,
    color: 'rgba(255,255,255,0.92)',
    fontWeight: '700',
    textAlign: 'center',
  },

  modalBtnsRow: { flexDirection: 'row', justifyContent: 'center', gap: 14 },

  modalBtn: { alignItems: 'center', justifyContent: 'center' },

  btnConfirm: {
    backgroundColor: '#E53935',
    ...(Platform.OS === 'ios'
      ? { shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } }
      : { elevation: 10 }),
  },
  btnCancel: {
    backgroundColor: '#2E7D32',
    ...(Platform.OS === 'ios'
      ? { shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } }
      : { elevation: 10 }),
  },

  modalBtnText: { color: '#fff', fontWeight: '900', fontSize: 15 },
});
