import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ImageBackground,
  Image,
  Pressable,
  Animated,
  Easing,
  useWindowDimensions,
  Vibration,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { addTickets, getTicketsTotal } from '../storage/ticketsStorage';
import { addCorrectAnswer } from '../storage/quizStatsStorage';
import {
  CATEGORIES,
  buildRoundQuestions,
  type QuizCategory,
  type QuizCategoryId,
  type QuizQuestion,
} from '../data/quizData';

const bg = require('../assets/bg.png');
const kangarooGlasses = require('../assets/kangaroo_glasses.png');

const trophyBronze = require('../assets/kangaroo_bronze.png');
const trophySilver = require('../assets/kangaroo_silver.png');
const trophyGold = require('../assets/kangaroo_gold.png');

type Mode = 'home' | 'quiz' | 'result';
type Pick = 'A' | 'B' | null;

const KEY_UNLOCKED_QUIZ = 'quiz_unlocked_categories_v1';
const KEY_LEVELS_QUIZ = 'quiz_levels_v1';
const LEVELS_PER_CATEGORY = 5;

function InlineFeedback({ ok }: { ok: boolean }) {
  const s = useRef(new Animated.Value(0.7)).current;

  useEffect(() => {
    s.setValue(0.7);
    Animated.spring(s, { toValue: 1, useNativeDriver: true, friction: 5, tension: 140 }).start();
  }, [ok, s]);

  return <Animated.Text style={[styles.inlineGif, { transform: [{ scale: s }] }]}>{ok ? '✅' : '❌'}</Animated.Text>;
}

function LevelDots({
  total,
  done,
  size,
  gap,
}: {
  total: number;
  done: number;
  size: number;
  gap: number;
}) {
  const arr = useMemo(() => Array.from({ length: total }, (_, i) => i), [total]);
  return (
    <View style={[styles.dotsRow, { columnGap: gap }]}>
      {arr.map((i) => (
        <View
          key={i}
          style={[
            styles.dot,
            { width: size, height: size, borderRadius: size / 2 },
            i < done ? styles.dotOn : styles.dotOff,
          ]}
        />
      ))}
    </View>
  );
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

async function readLevelsMap(): Promise<Record<string, number>> {
  try {
    const raw = await AsyncStorage.getItem(KEY_LEVELS_QUIZ);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, number> = {};
    Object.keys(parsed).forEach((k) => {
      const v = Number((parsed as any)[k]);
      out[k] = Number.isFinite(v) ? Math.max(0, Math.min(LEVELS_PER_CATEGORY, v)) : 0;
    });
    return out;
  } catch {
    return {};
  }
}

async function writeLevelsMap(map: Record<string, number>) {
  try {
    await AsyncStorage.setItem(KEY_LEVELS_QUIZ, JSON.stringify(map));
  } catch {}
}

export default function QuizScreen() {
  const { width, height } = useWindowDimensions();

  const isTiny = height <= 700 || width <= 350;
  const isSmall = height <= 780 || width <= 390;

  const [mode, setMode] = useState<Mode>('home');
  const [ticketsTotal, setTicketsTotal] = useState(0);

  const [persistUnlocked, setPersistUnlocked] = useState<QuizCategoryId[]>([]);
  const [levelsMap, setLevelsMap] = useState<Record<string, number>>({});

  const [category, setCategory] = useState<QuizCategory | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);

  const [picked, setPicked] = useState<Pick>(null);
  const [confirmed, setConfirmed] = useState(false);

  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [earnedTickets, setEarnedTickets] = useState(0);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);

  const [level, setLevel] = useState(1);

  const fade = useRef(new Animated.Value(1)).current;
  const slide = useRef(new Animated.Value(0)).current;

  const homeFade = useRef(new Animated.Value(1)).current;
  const homeSlide = useRef(new Animated.Value(0)).current;

  const resultFade = useRef(new Animated.Value(1)).current;
  const resultSlide = useRef(new Animated.Value(0)).current;

  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastScale = useRef(new Animated.Value(0.98)).current;
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const q = questions[index];

  const ui = useMemo(() => {
    const pad = isTiny ? 10 : isSmall ? 12 : 14;
    const cardPad = isTiny ? 12 : isSmall ? 14 : 16;

    const hero = isTiny ? 104 : isSmall ? 124 : 165;
    const btnH = isTiny ? 40 : isSmall ? 46 : 52;
    const homeK = isTiny ? 112 : isSmall ? 140 : 168;

    const bubblePadV = isTiny ? 12 : isSmall ? 14 : 18;
    const bubblePadH = isTiny ? 12 : isSmall ? 14 : 16;

    const resImgW = isTiny ? 165 : isSmall ? 200 : 260;
    const resImgH = isTiny ? 210 : isSmall ? 246 : 302;

    const factFont = isTiny ? 12 : isSmall ? 13 : 14;
    const questionFont = isTiny ? 14 : isSmall ? 15 : 16;

    const titleFont = isTiny ? 18 : isSmall ? 20 : 22;
    const sectionFont = isTiny ? 14 : isSmall ? 15 : 16;

    const catHeight = isTiny ? 104 : isSmall ? 122 : 132;
    const catIcon = isTiny ? 44 : 54;

    const answerFont = isTiny ? 13 : isSmall ? 14 : 15;
    const answerPadV = isTiny ? 10 : isSmall ? 12 : 14;

    const toastFont = isTiny ? 12 : isSmall ? 13 : 14;

    const gap = isTiny ? 10 : 12;
    const cardW = Math.floor((width - pad * 2 - gap) / 2);

    const homeBottom = isTiny ? 92 : 120;
    const quizBottom = isTiny ? 16 : 22;

    const dotSize = isTiny ? 6 : 7;
    const dotGap = isTiny ? 5 : 6;

    const miniW = isTiny ? 34 : 40;

    const titleGap = isTiny ? 6 : 8;
    const bottomGap = isTiny ? 6 : 8;

    return {
      pad,
      cardPad,
      hero,
      btnH,
      homeK,
      bubblePadV,
      bubblePadH,
      resImgW,
      resImgH,
      factFont,
      questionFont,
      titleFont,
      sectionFont,
      catHeight,
      catIcon,
      answerFont,
      answerPadV,
      toastFont,
      gap,
      cardW,
      homeBottom,
      quizBottom,
      dotSize,
      dotGap,
      miniW,
      titleGap,
      bottomGap,
    };
  }, [isSmall, isTiny, width]);

  const animateQuizIn = useCallback(() => {
    fade.setValue(0);
    slide.setValue(10);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(slide, { toValue: 0, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [fade, slide]);

  const animateHomeIn = useCallback(() => {
    homeFade.setValue(0);
    homeSlide.setValue(10);
    Animated.parallel([
      Animated.timing(homeFade, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(homeSlide, { toValue: 0, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [homeFade, homeSlide]);

  const animateResultIn = useCallback(() => {
    resultFade.setValue(0);
    resultSlide.setValue(10);
    Animated.parallel([
      Animated.timing(resultFade, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(resultSlide, { toValue: 0, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [resultFade, resultSlide]);

  const hideToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    Animated.parallel([
      Animated.timing(toastOpacity, { toValue: 0, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(toastScale, { toValue: 0.98, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [toastOpacity, toastScale]);

  const showToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    toastOpacity.setValue(0);
    toastScale.setValue(0.98);
    Animated.parallel([
      Animated.timing(toastOpacity, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(toastScale, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();

    toastTimerRef.current = setTimeout(() => {
      hideToast();
    }, 2000);
  }, [hideToast, toastOpacity, toastScale]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const resetRun = useCallback(() => {
    setIndex(0);
    setPicked(null);
    setConfirmed(false);
    setIsCorrect(null);
    setCorrectAnswers(0);
    setEarnedTickets(0);
    hideToast();
  }, [hideToast]);

  const resetToHome = useCallback(() => {
    setMode('home');
    setCategory(null);
    setQuestions([]);
    setLevel(1);
    resetRun();
    requestAnimationFrame(animateHomeIn);
  }, [animateHomeIn, resetRun]);

  const loadAll = useCallback(async () => {
    const t = await getTicketsTotal().catch(() => 0);
    setTicketsTotal(t);

    const arr = (await readStringArray(KEY_UNLOCKED_QUIZ)) as QuizCategoryId[];
    const clean = arr.filter(Boolean) as QuizCategoryId[];
    setPersistUnlocked(clean);

    const lm = await readLevelsMap();
    setLevelsMap(lm);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
      resetToHome();
      return () => {};
    }, [loadAll, resetToHome])
  );

  const unlockByTickets = useMemo(() => {
    const t = ticketsTotal;
    return {
      football: true,
      basketball: true,
      tennis: t >= 10,
      volleyball: t >= 20,
      boxing: t >= 30,
      random: t >= 40,
    } as Record<QuizCategoryId, boolean>;
  }, [ticketsTotal]);

  const unlockMap = useMemo(() => {
    const persisted = new Set<QuizCategoryId>(persistUnlocked);
    const merged: Record<QuizCategoryId, boolean> = {
      football: true,
      basketball: true,
      tennis: false,
      volleyball: false,
      boxing: false,
      random: false,
    };
    (Object.keys(merged) as QuizCategoryId[]).forEach((id) => {
      merged[id] = !!unlockByTickets[id] || persisted.has(id);
    });
    return merged;
  }, [persistUnlocked, unlockByTickets]);

  const visibleCategories: QuizCategory[] = useMemo(() => {
    return CATEGORIES.map((c) => ({ ...c, isLocked: !unlockMap[c.id] }));
  }, [unlockMap]);

  const persistUnlock = useCallback(async (id: QuizCategoryId) => {
    setPersistUnlocked((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      writeStringArray(KEY_UNLOCKED_QUIZ, next);
      return next;
    });
  }, []);

  const startCategory = useCallback(
    async (cat: QuizCategory) => {
      if (cat.isLocked) return;

      await persistUnlock(cat.id);

      const done = Math.max(0, Math.min(LEVELS_PER_CATEGORY, Number(levelsMap[cat.id] ?? 0)));
      const nextLevel = Math.min(LEVELS_PER_CATEGORY, done + 1);
      setLevel(nextLevel);

      const set = buildRoundQuestions(cat.id, 5);
      setCategory({ ...cat, isLocked: false });
      setQuestions(set);
      resetRun();
      setMode('quiz');
      requestAnimationFrame(animateQuizIn);
    },
    [animateQuizIn, levelsMap, persistUnlock, resetRun]
  );

  const goNext = useCallback(() => {
    hideToast();
    if (index >= questions.length - 1) {
      setMode('result');
      requestAnimationFrame(animateResultIn);
      return;
    }
    setIndex((i) => i + 1);
    setPicked(null);
    setConfirmed(false);
    setIsCorrect(null);
    requestAnimationFrame(animateQuizIn);
  }, [animateQuizIn, animateResultIn, hideToast, index, questions.length]);

  const onConfirm = useCallback(() => {
    if (!q) return;
    if (!picked || confirmed) return;

    setConfirmed(true);

    const ok = picked === q.correct;
    setIsCorrect(ok);

    if (ok) {
      setCorrectAnswers((x) => x + 1);
      setEarnedTickets((x) => x + 2);
      addTickets(2).then(setTicketsTotal).catch(() => {});
      if (category?.id) addCorrectAnswer(category.id, 1).catch(() => {});
      showToast();
    } else {
      Vibration.vibrate(110);
    }
  }, [category?.id, confirmed, picked, q, showToast]);

  const finalizeLevelIfNeeded = useCallback(async () => {
    if (!category?.id) return;
    const id = category.id;
    const currentDone = Math.max(0, Math.min(LEVELS_PER_CATEGORY, Number(levelsMap[id] ?? 0)));
    if (level <= currentDone) return;

    const nextDone = Math.max(currentDone, Math.min(LEVELS_PER_CATEGORY, level));
    const nextMap = { ...levelsMap, [id]: nextDone };
    setLevelsMap(nextMap);
    await writeLevelsMap(nextMap);
  }, [category?.id, level, levelsMap]);

  useEffect(() => {
    if (mode === 'result') {
      finalizeLevelIfNeeded().catch(() => {});
    }
  }, [finalizeLevelIfNeeded, mode]);

  const onPlayAgain = useCallback(() => {
    hideToast();
    if (category) startCategory({ ...category, isLocked: false });
    else resetToHome();
  }, [category, hideToast, resetToHome, startCategory]);

  const onNextLevel = useCallback(() => {
    hideToast();
    if (!category) return resetToHome();

    const id = category.id;
    const done = Math.max(0, Math.min(LEVELS_PER_CATEGORY, Number(levelsMap[id] ?? 0)));
    const nextLevel = Math.min(LEVELS_PER_CATEGORY, done + 1);

    setLevel(nextLevel);
    const set = buildRoundQuestions(id, 5);
    setQuestions(set);
    resetRun();
    setMode('quiz');
    requestAnimationFrame(animateQuizIn);
  }, [animateQuizIn, category, hideToast, levelsMap, resetRun, resetToHome]);

  const resultPack = useMemo(() => {
    const message = 'Great job! Every comparison helps you understand sports stats better.';
    if (earnedTickets <= 4) return { img: trophyBronze, message };
    if (earnedTickets <= 8) return { img: trophySilver, message };
    return { img: trophyGold, message };
  }, [earnedTickets]);

  if (mode === 'home') {
    return (
      <ImageBackground source={bg} resizeMode="cover" style={styles.root}>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <Animated.View style={{ flex: 1, opacity: homeFade, transform: [{ translateY: homeSlide }] }}>
            <View style={[styles.homeTop, { paddingHorizontal: ui.pad }]}>
              <Text style={[styles.title, { fontSize: ui.titleFont }]}>Quiz</Text>
              <View style={styles.ticketsPill}>
                <Text style={[styles.ticketsText, { fontSize: isTiny ? 12 : 14 }]}>Tickets: {ticketsTotal}</Text>
              </View>
            </View>

            <Image
              source={kangarooGlasses}
              style={{
                width: ui.homeK,
                height: ui.homeK,
                alignSelf: 'center',
                marginTop: isTiny ? 6 : 8,
                marginBottom: isTiny ? 4 : 6,
              }}
              resizeMode="contain"
            />

            <Text style={[styles.sectionTitle, { fontSize: ui.sectionFont, paddingHorizontal: ui.pad }]}>Categories</Text>

            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: ui.homeBottom }} showsVerticalScrollIndicator={false}>
              <View style={[styles.grid, { paddingHorizontal: ui.pad, columnGap: ui.gap, rowGap: ui.gap }]}>
                {visibleCategories.map((cat, i) => (
                  <CategoryCard
                    key={cat.id}
                    cat={cat}
                    w={ui.cardW}
                    h={ui.catHeight}
                    icon={ui.catIcon}
                    index={i}
                    onPress={() => startCategory(cat)}
                    levelsDone={Math.max(0, Math.min(LEVELS_PER_CATEGORY, Number(levelsMap[cat.id] ?? 0)))}
                    dotSize={ui.dotSize}
                    dotGap={ui.dotGap}
                    miniW={ui.miniW}
                    titleGap={ui.titleGap}
                    bottomGap={ui.bottomGap}
                  />
                ))}
              </View>
            </ScrollView>
          </Animated.View>
        </SafeAreaView>
      </ImageBackground>
    );
  }

  if (mode === 'result') {
    const id = category?.id ?? '';
    const done = Math.max(0, Math.min(LEVELS_PER_CATEGORY, Number(levelsMap[id] ?? 0)));
    const canNext = !!category && done < LEVELS_PER_CATEGORY;

    return (
      <ImageBackground source={bg} resizeMode="cover" style={styles.root}>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <View style={[styles.topRow, { paddingHorizontal: ui.pad }]}>
            <Text style={[styles.topTitle, { fontSize: isTiny ? 16 : isSmall ? 18 : 20 }]}>Correct Answers: {correctAnswers}</Text>
            <View style={styles.ticketsPill}>
              <Text style={[styles.ticketsText, { fontSize: isTiny ? 12 : 14 }]}>Tickets: {ticketsTotal}</Text>
            </View>
          </View>

          <Animated.View style={{ flex: 1, opacity: resultFade, transform: [{ translateY: resultSlide }] }}>
            <ScrollView contentContainerStyle={{ paddingBottom: isTiny ? 18 : 24 }} style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
              <View style={[styles.resultBubble, { marginHorizontal: ui.pad, paddingVertical: ui.bubblePadV, paddingHorizontal: ui.bubblePadH }]}>
                <Text style={[styles.resultBubbleText, { fontSize: isTiny ? 15 : isSmall ? 16 : 18 }]}>{resultPack.message}</Text>
                <Text style={[styles.resultBubbleSub, { fontSize: isTiny ? 13 : 14 }]}>You got {earnedTickets} tickets this round.</Text>
                {category ? (
                  <View style={{ marginTop: isTiny ? 10 : 12, alignItems: 'center' }}>
                    <Text style={[styles.levelText, { fontSize: isTiny ? 12 : 13 }]}>
                      Level {Math.min(LEVELS_PER_CATEGORY, done)} / {LEVELS_PER_CATEGORY}
                    </Text>
                  </View>
                ) : null}
              </View>

              <Image
                source={resultPack.img}
                resizeMode="contain"
                style={{ width: ui.resImgW, height: ui.resImgH, alignSelf: 'center', marginTop: isTiny ? 8 : isSmall ? 10 : 16 }}
              />

              <View style={{ height: isTiny ? 8 : isSmall ? 10 : 14 }} />

              <View style={{ paddingHorizontal: ui.pad }}>
                {canNext ? (
                  <Pressable onPress={onNextLevel} style={({ pressed }) => [styles.primaryBtn, { height: ui.btnH }, pressed && { transform: [{ scale: 0.98 }] }]}>
                    <Text style={[styles.primaryBtnText, { fontSize: isTiny ? 15 : 16 }]}>Next Level</Text>
                  </Pressable>
                ) : (
                  <Pressable onPress={onPlayAgain} style={({ pressed }) => [styles.primaryBtn, { height: ui.btnH }, pressed && { transform: [{ scale: 0.98 }] }]}>
                    <Text style={[styles.primaryBtnText, { fontSize: isTiny ? 15 : 16 }]}>Play Again</Text>
                  </Pressable>
                )}

                <Pressable onPress={resetToHome} style={({ pressed }) => [styles.secondaryBtn, { height: ui.btnH }, pressed && { opacity: 0.88 }]}>
                  <Text style={[styles.secondaryBtnText, { fontSize: isTiny ? 15 : 16 }]}>Quiz Categories</Text>
                </Pressable>
              </View>
            </ScrollView>
          </Animated.View>
        </SafeAreaView>
      </ImageBackground>
    );
  }

  return (
    <ImageBackground source={bg} resizeMode="cover" style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={[styles.topRow, { paddingHorizontal: ui.pad }]}>
          <Pressable onPress={resetToHome} style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.8 }]}>
            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 18 }}>{'‹'}</Text>
          </Pressable>

          <View style={{ alignItems: 'center' }}>
            <Text style={[styles.topTitle, { fontSize: isTiny ? 15 : isSmall ? 16 : 18 }]}>Tickets: {ticketsTotal}</Text>
            {category ? (
              <Text style={[styles.levelTop, { fontSize: isTiny ? 12 : 13 }]}>
                Level {level} / {LEVELS_PER_CATEGORY}
              </Text>
            ) : null}
          </View>

          <View style={styles.scorePill}>
            <Text style={styles.scoreText}>+{earnedTickets}</Text>
          </View>
        </View>

        <View style={{ paddingHorizontal: ui.pad, marginTop: isTiny ? 6 : 8 }}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.toast,
              {
                opacity: toastOpacity,
                transform: [{ scale: toastScale }],
                paddingVertical: isTiny ? 8 : 10,
                paddingHorizontal: isTiny ? 12 : 14,
              },
            ]}
          >
            <Text style={[styles.toastText, { fontSize: ui.toastFont }]}>+2 tickets for correct answer</Text>
          </Animated.View>
        </View>

        <Animated.View style={{ flex: 1, opacity: fade, transform: [{ translateY: slide }] }}>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: ui.quizBottom }} showsVerticalScrollIndicator={false}>
            <View style={[styles.quizCard, { marginHorizontal: ui.pad, padding: ui.cardPad, marginTop: isTiny ? 10 : 14 }]}>
              {category?.illustration ? (
                <Image source={category.illustration} style={{ width: '100%', height: ui.hero, marginBottom: isTiny ? 8 : 10 }} resizeMode="contain" />
              ) : null}

              <Text style={[styles.question, { fontSize: ui.questionFont }]}>{q?.prompt}</Text>

              <View style={{ height: isTiny ? 8 : 10 }} />

              <Answer
                title={q?.a ?? ''}
                onPress={() => setPicked('A')}
                disabled={confirmed}
                state={
                  confirmed
                    ? q?.correct === 'A'
                      ? 'correct'
                      : picked === 'A'
                      ? 'wrong'
                      : 'idle'
                    : picked === 'A'
                    ? 'selected'
                    : 'idle'
                }
                fontSize={ui.answerFont}
                padV={ui.answerPadV}
              />

              <View style={{ height: isTiny ? 8 : 10 }} />

              <Answer
                title={q?.b ?? ''}
                onPress={() => setPicked('B')}
                disabled={confirmed}
                state={
                  confirmed
                    ? q?.correct === 'B'
                      ? 'correct'
                      : picked === 'B'
                      ? 'wrong'
                      : 'idle'
                    : picked === 'B'
                    ? 'selected'
                    : 'idle'
                }
                fontSize={ui.answerFont}
                padV={ui.answerPadV}
              />

              {!confirmed ? (
                <Pressable
                  onPress={onConfirm}
                  disabled={!picked}
                  style={({ pressed }) => [
                    styles.confirmBtn,
                    { height: ui.btnH },
                    !picked && { opacity: 0.35 },
                    pressed && picked && { transform: [{ scale: 0.98 }] },
                  ]}
                >
                  <Text style={[styles.confirmText, { fontSize: isTiny ? 15 : 16 }]}>Confirm</Text>
                </Pressable>
              ) : (
                <View style={styles.factBox}>
                  <View style={styles.factRow}>
                    {isCorrect !== null ? <InlineFeedback ok={isCorrect} /> : null}
                    <Text style={[styles.factText, { fontSize: ui.factFont }]}>{q?.fact}</Text>
                  </View>

                  <Pressable onPress={goNext} style={({ pressed }) => [styles.nextBtn, { height: ui.btnH }, pressed && { transform: [{ scale: 0.98 }] }]}>
                    <Text style={[styles.nextText, { fontSize: isTiny ? 15 : 16 }]}>{index === questions.length - 1 ? 'Finish' : 'Next'}</Text>
                  </Pressable>
                </View>
              )}

              <Text style={[styles.progress, { marginTop: isTiny ? 8 : 10 }]}>
                {index + 1} / {questions.length}
              </Text>
            </View>
          </ScrollView>
        </Animated.View>
      </SafeAreaView>
    </ImageBackground>
  );
}

function CategoryCard({
  cat,
  w,
  h,
  icon,
  index,
  onPress,
  levelsDone,
  dotSize,
  dotGap,
  miniW,
  titleGap,
  bottomGap,
}: {
  cat: QuizCategory;
  w: number;
  h: number;
  icon: number;
  index: number;
  onPress: () => void;
  levelsDone: number;
  dotSize: number;
  dotGap: number;
  miniW: number;
  titleGap: number;
  bottomGap: number;
}) {
  const a = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    a.stopAnimation();
    a.setValue(0);
    Animated.timing(a, {
      toValue: 1,
      duration: 240,
      delay: Math.min(8, index) * 55,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [a, index]);

  const tY = a.interpolate({ inputRange: [0, 1], outputRange: [10, 0] });

  return (
    <Animated.View style={{ opacity: a, transform: [{ translateY: tY }] }}>
      <Pressable
        onPress={onPress}
        disabled={cat.isLocked}
        style={({ pressed }) => [
          styles.catCard,
          { width: w, height: h },
          cat.isLocked && { opacity: 0.55 },
          pressed && !cat.isLocked && { transform: [{ scale: 0.985 }] },
        ]}
      >
        <View style={styles.catInner}>
          <View style={styles.catTop}>
            <Image source={cat.illustration} style={{ width: icon, height: icon }} resizeMode="contain" />
            {cat.isLocked ? (
              <View style={styles.lockPill}>
                <Text style={styles.lockText}>Locked</Text>
              </View>
            ) : (
              <View style={styles.openPill}>
                <Text style={styles.openText}>Open</Text>
              </View>
            )}
          </View>

          <Text style={[styles.catTitle, { marginTop: titleGap }]} numberOfLines={1}>
            {cat.title}
          </Text>

          <View style={{ flex: 1 }} />

          <View style={[styles.levelRow, { marginTop: bottomGap }]}>
            <View style={styles.dotsWrap}>
              <LevelDots total={LEVELS_PER_CATEGORY} done={levelsDone} size={dotSize} gap={dotGap} />
            </View>
            <Text style={[styles.levelMini, { width: miniW }]} numberOfLines={1}>
              {levelsDone}/{LEVELS_PER_CATEGORY}
            </Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function Answer({
  title,
  onPress,
  state,
  disabled,
  fontSize,
  padV,
}: {
  title: string;
  onPress: () => void;
  state: 'idle' | 'selected' | 'correct' | 'wrong';
  disabled: boolean;
  fontSize: number;
  padV: number;
}) {
  const bgColor =
    state === 'correct'
      ? 'rgba(0, 200, 120, 0.28)'
      : state === 'wrong'
      ? 'rgba(255, 60, 90, 0.26)'
      : state === 'selected'
      ? 'rgba(243,154,46,0.22)'
      : 'rgba(255,255,255,0.08)';

  const borderColor =
    state === 'correct'
      ? 'rgba(0, 200, 120, 0.55)'
      : state === 'wrong'
      ? 'rgba(255, 60, 90, 0.55)'
      : state === 'selected'
      ? 'rgba(243,154,46,0.55)'
      : 'rgba(255,255,255,0.12)';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.answer,
        { paddingVertical: padV },
        { backgroundColor: bgColor, borderColor },
        pressed && !disabled && { transform: [{ scale: 0.99 }] },
      ]}
    >
      <Text style={[styles.answerText, { fontSize }]} numberOfLines={2}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  safe: { flex: 1 },

  homeTop: { paddingTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#fff', fontWeight: '900' },

  ticketsPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  ticketsText: { color: 'rgba(255,255,255,0.92)', fontWeight: '800' },

  sectionTitle: { marginTop: 10, marginBottom: 12, color: 'rgba(255,255,255,0.92)', fontWeight: '900' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },

  catCard: {
    borderRadius: 18,
    padding: 12,
    backgroundColor: 'rgba(94, 45, 160, 0.40)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  catInner: { flex: 1 },

  catTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },

  openPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(0,200,120,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(0,200,120,0.35)',
  },
  openText: { color: '#fff', fontWeight: '900', fontSize: 12 },

  lockPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  lockText: { color: '#fff', fontWeight: '900', fontSize: 12 },

  catTitle: { color: '#fff', fontWeight: '900', fontSize: 15 },

  levelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 },
  dotsWrap: { flex: 1, minWidth: 0, overflow: 'hidden' },
  dotsRow: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, minWidth: 0 },

  dot: { borderWidth: 1 },
  dotOn: { backgroundColor: 'rgba(243,154,46,0.90)', borderColor: 'rgba(243,154,46,0.95)' },
  dotOff: { backgroundColor: 'rgba(255,255,255,0.10)', borderColor: 'rgba(255,255,255,0.14)' },

  levelMini: {
    color: 'rgba(255,255,255,0.78)',
    fontWeight: '900',
    fontSize: 12,
    textAlign: 'right',
    flexShrink: 0,
  },

  topRow: { paddingTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },

  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },

  topTitle: { color: '#fff', fontWeight: '900' },
  levelTop: { marginTop: 2, color: 'rgba(255,255,255,0.75)', fontWeight: '900' },

  scorePill: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(243,154,46,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(243,154,46,0.35)',
    minWidth: 54,
    alignItems: 'center',
  },
  scoreText: { color: '#fff', fontWeight: '900' },

  toast: {
    alignSelf: 'center',
    borderRadius: 999,
    backgroundColor: 'rgba(0, 200, 120, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(0, 200, 120, 0.35)',
  },
  toastText: { color: 'rgba(255,255,255,0.96)', fontWeight: '900', letterSpacing: 0.2 },

  quizCard: {
    borderRadius: 18,
    backgroundColor: 'rgba(94, 45, 160, 0.42)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },

  question: { color: '#fff', fontWeight: '900', textAlign: 'center' },

  answer: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14 },
  answerText: { color: '#fff', fontWeight: '900', textAlign: 'center' },

  confirmBtn: {
    marginTop: 14,
    borderRadius: 999,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F39A2E',
    width: '100%',
    ...(Platform.OS === 'ios'
      ? { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 8 } }
      : { elevation: 8 }),
  },
  confirmText: { color: '#fff', fontWeight: '900' },

  factBox: {
    marginTop: 12,
    borderRadius: 14,
    padding: 12,
    backgroundColor: 'rgba(0,0,0,0.20)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  factRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  factText: { flex: 1, color: 'rgba(255,255,255,0.92)', fontWeight: '700', lineHeight: 18 },

  inlineGif: { width: 44, height: 44, textAlign: 'center', textAlignVertical: 'center', fontSize: 28 },

  nextBtn: { marginTop: 10, borderRadius: 999, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#8A2BE2', width: '100%' },
  nextText: { color: '#fff', fontWeight: '900' },

  progress: { textAlign: 'center', color: 'rgba(255,255,255,0.65)', fontWeight: '800', fontSize: 12 },

  resultBubble: { marginTop: 18, borderRadius: 22, backgroundColor: 'rgba(160, 90, 255, 0.22)', borderWidth: 1, borderColor: 'rgba(255, 150, 70, 0.55)' },
  resultBubbleText: { color: '#fff', fontWeight: '900', textAlign: 'center', lineHeight: 24 },
  resultBubbleSub: { marginTop: 14, color: 'rgba(255,255,255,0.92)', fontWeight: '800', textAlign: 'center' },

  levelText: { color: 'rgba(255,255,255,0.82)', fontWeight: '900' },

  primaryBtn: {
    marginTop: 14,
    borderRadius: 999,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F39A2E',
    width: '100%',
    ...(Platform.OS === 'ios'
      ? { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 8 } }
      : { elevation: 8 }),
  },
  primaryBtnText: { color: '#fff', fontWeight: '900' },

  secondaryBtn: {
    marginTop: 12,
    borderRadius: 999,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    width: '100%',
    ...(Platform.OS === 'ios'
      ? { shadowColor: '#000', shadowOpacity: 0.10, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } }
      : { elevation: 6 }),
  },
  secondaryBtnText: { color: '#fff', fontWeight: '900' },
});
