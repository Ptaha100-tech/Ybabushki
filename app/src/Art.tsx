import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, ImageStyle, Platform, View, StyleProp, Text, TextStyle } from 'react-native';
import { AnimClip } from './AnimClip';
import { animUri, artSrc, useArtTick } from './art';
import { HeroKey, heroImg, ICONS, Pose, SCENES } from './heroes';

/** Персонаж в нужной позе. Размер — высота в пикселях. */
export function HeroPic({ hero, pose, size, style }: { hero: HeroKey; pose: Pose; size: number; style?: StyleProp<ImageStyle> }) {
  useArtTick();
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(y, { toValue: -size * 0.03, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(y, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [y, size]);
  const still = (
    <Animated.Image source={artSrc(`hero:${hero}:${pose}`, heroImg(hero, pose))} resizeMode="contain" style={[{ width: size * 0.9, height: size }, style as any, { transform: [{ translateY: y }] }]} />
  );
  // Если в админке поставлен ролик для этой позы — показываем живого героя.
  return animUri(`anim:hero:${hero}:${pose}`) ? <AnimClip slot={`anim:hero:${hero}:${pose}`} size={size} fallback={still} /> : still;
}

/** Лёгкое парение (шарики, значки): плавно покачивает содержимое вверх-вниз. */
export function Float({ children, amp = 6, delay = 0, style }: { children: React.ReactNode; amp?: number; delay?: number; style?: StyleProp<any> }) {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const nd = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(y, { toValue: -amp, duration: 1400, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: nd }),
        Animated.timing(y, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: nd }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [y, amp, delay]);
  return <Animated.View style={[style, { transform: [{ translateY: y }] }]}>{children}</Animated.View>;
}

const CONFETTI = ['#FF6B6B', '#FFD43B', '#69DB7C', '#4DABF7', '#DA77F2', '#FFA94D'];

/** Конфетти: цветные кусочки падают сверху вниз и тают (один раз при показе). */
export function Confetti({ count = 26 }: { count?: number }) {
  const pieces = useRef(
    Array.from({ length: count }, (_, i) => ({
      x: Math.random() * 100, size: 6 + Math.random() * 8, color: CONFETTI[i % CONFETTI.length], delay: Math.random() * 400,
      dur: 1100 + Math.random() * 900, drift: (Math.random() - 0.5) * 80, round: Math.random() > 0.5, v: new Animated.Value(0),
    })),
  ).current;
  useEffect(() => {
    pieces.forEach((p) => Animated.timing(p.v, { toValue: 1, duration: p.dur, delay: p.delay, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' }).start());
  }, [pieces]);
  return (
    <View pointerEvents="none" style={{ height: 0, alignSelf: 'stretch', zIndex: 20 }}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', left: `${p.x}%`, top: -10, width: p.size, height: p.size * (p.round ? 1 : 1.6), borderRadius: p.round ? p.size : 2, backgroundColor: p.color,
            opacity: p.v.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
            transform: [{ translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, 260] }) }, { translateX: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) }, { rotate: p.v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${360 + p.drift * 3}deg`] }) }],
          }}
        />
      ))}
    </View>
  );
}

/** Значок из набора иллюстраций. */
export function Icon({ name, size = 40, style }: { name: keyof typeof ICONS; size?: number; style?: StyleProp<ImageStyle> }) {
  useArtTick();
  return <Image source={artSrc(`icon:${String(name)}`, ICONS[name])} resizeMode="contain" style={[{ width: size, height: size }, style]} />;
}

/** Групповая сцена (иллюстрация с тремя героями). */
export function Scene({ name, width, ratio, style }: { name: keyof typeof SCENES; width: number; ratio: number; style?: StyleProp<ImageStyle> }) {
  useArtTick();
  return <Image source={artSrc(`scene:${String(name)}`, SCENES[name])} resizeMode="contain" style={[{ width, height: width / ratio }, style]} />;
}

/** Эмодзи → наша картинка. Всё, чего здесь нет, остаётся обычным эмодзи. */
const EMOJI: Record<string, keyof typeof ICONS> = {
  '📚': 'n_learn', '🎮': 'n_games', '🏆': 'n_rating', '👤': 'n_profile',
  '⭐': 'n_xp', '🌟': 'n_xp', '🔥': 'n_fire', '☄': 'n_fire', '✅': 'n_ok',
  '🥇': 'n_ribbon', '🥈': 'n_medals', '🥉': 'n_medals', '🏅': 'n_badges', '🌱': 'n_sprout',
  '🎉': 'n_party', '💡': 'n_bulb', '⚡': 'n_clock', '❓': 'n_card',
  '📘': 'n_prog', '🎯': 'n_vpr', '🎓': 'n_oge', '🏁': 'n_ege',
  '🧭': 'n_explorer', '👨‍🏫': 'n_t_m', '👩‍🏫': 'n_t_f', '🧔': 'n_p_m', '👩': 'n_p_f', '📱': 'n_app', '🎒': 'backpack', '🪙': 'medal', '📌': 'n_hw', '♾': 'n_unl', '👦': 'n_g_m', '👧': 'n_g_f',
  '🔢': 'n_math', '📝': 'n_rus', '📖': 'n_lit', '🌳': 'n_okr', '🧬': 'n_bio', '🌍': 'n_geo', '🧪': 'n_chem', '🏛': 'n_hist', '💻': 'n_inf',
};
const SUBJECT_ICON: Record<string, keyof typeof ICONS> = {
  Математика: 'n_math', 'Русский язык': 'n_rus', Литература: 'n_lit', 'Окружающий мир': 'n_okr', Биология: 'n_bio',
  'Английский язык': 'n_eng', География: 'n_geo', Физика: 'n_phys', Химия: 'n_chem', История: 'n_hist', Информатика: 'n_inf',
};

/** Значок предмета по его названию (для английского значка пока нет — тогда эмодзи). */
export function SubjectIcon({ title, fallback, size = 36 }: { title?: string; fallback?: string; size?: number }) {
  const k = title ? SUBJECT_ICON[title] : undefined;
  if (k) return <Icon name={k} size={size} />;
  return <Text style={{ fontSize: size * 0.8 }}>{fallback ?? '📘'}</Text>;
}

/** Одиночный эмодзи → картинка (если есть). */
export function Emo({ e, size = 22 }: { e: string; size?: number }) {
  const k = EMOJI[e.replace(/\uFE0F/g, '')];
  return k ? <Icon name={k} size={size} /> : <Text style={{ fontSize: size * 0.85 }}>{e}</Text>;
}

const EMOJI_RX = new RegExp('(' + Object.keys(EMOJI).map((k) => k + '\\uFE0F?').join('|') + ')');

/** Текст, где известные эмодзи заменены нашими картинками (размер берётся из шрифта). */
export function RichText({ children, style, imgSize }: { children: React.ReactNode; style?: StyleProp<TextStyle>; imgSize?: number }) {
  useArtTick();
  const flat = StyleSheetFlat(style);
  const size = imgSize ?? Math.round((flat.fontSize ?? 16) * 1.35);
  const parts: React.ReactNode[] = [];
  React.Children.toArray(children).forEach((c, ci) => {
    if (typeof c === 'string' || typeof c === 'number') {
      String(c)
        .split(EMOJI_RX)
        .forEach((piece, i) => {
          const k = EMOJI[piece.replace(/\uFE0F/g, '')];
          parts.push(k ? <Image key={ci + '-' + i} source={artSrc(`icon:${k}`, ICONS[k])} resizeMode="contain" style={{ width: size, height: size }} /> : piece);
        });
    } else parts.push(c);
  });
  return <Text style={style}>{parts}</Text>;
}

function StyleSheetFlat(style: StyleProp<TextStyle>): TextStyle {
  const out: TextStyle = {};
  const walk = (s: any) => {
    if (!s) return;
    if (Array.isArray(s)) s.forEach(walk);
    else Object.assign(out, s);
  };
  walk(style);
  return out;
}
