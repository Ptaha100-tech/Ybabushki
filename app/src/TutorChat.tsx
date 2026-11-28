import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { api, errMsg } from './api';
import { HeroPic } from './Art';
import { HERO_NAMES, useHero } from './heroes';
import { play, speak } from './sound';
import { Button, colors, ErrorText, Muted } from './ui';

export interface TutorCtx {
  topicTitle?: string;
  subject?: string;
  prompt?: string;
  options?: string[];
  studentAnswer?: string;
  correct?: boolean;
  correctAnswer?: string;
  explanation?: string;
}
interface Msg { id: string; role: 'user' | 'assistant'; content: string }

/** Чат с ИИ-репетитором (герой-помощник). ctx — что сейчас на экране (задание, результат). */
export function TutorChat({ ctx, compact, onClose }: { ctx?: TutorCtx; compact?: boolean; onClose?: () => void }) {
  const hero = useHero();
  const name = HERO_NAMES[hero];
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [left, setLeft] = useState<number | null>(null);
  const [off, setOff] = useState(false);
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    api.tutorStatus().then((s) => { setLeft(s.left); setOff(!s.enabled); }).catch(() => undefined);
    api.tutorHistory().then((h) => setMsgs(h.map((m) => ({ id: m.id, role: m.role as any, content: m.content })))).catch(() => undefined);
  }, []);
  useEffect(() => {
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  }, [msgs.length, busy]);

  const send = useCallback(
    async (t: string) => {
      const m = t.trim();
      if (!m || busy) return;
      setError('');
      setText('');
      setMsgs((x) => [...x, { id: 'u' + Date.now(), role: 'user', content: m }]);
      setBusy(true);
      play('click');
      try {
        const r = await api.tutorChat({ message: m, hero, ctx });
        setMsgs((x) => [...x, { id: 'a' + Date.now(), role: 'assistant', content: r.reply }]);
        setLeft(r.left);
        play('flip');
      } catch (e) {
        setError(errMsg(e));
      }
      setBusy(false);
    },
    [busy, hero, ctx],
  );

  const quick = ctx?.prompt
    ? ctx.correct === undefined
      ? ['💡 Дай подсказку', '🤔 Объясни проще', '📘 Покажи похожий пример', '🧠 Проверь мою мысль']
      : ctx.correct
        ? ['Объясни, почему так', 'Дай задачку посложнее', 'Как запомнить?']
        : ['Почему я ошибся?', 'Объясни решение', 'Как запомнить?']
    : ['Объясни тему', 'Как лучше запоминать?', 'Составь мини-тест', 'Помоги с домашкой'];

  const clear = async () => {
    await api.tutorClear().catch(() => undefined);
    setMsgs([]);
  };

  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 20, borderWidth: 2, borderColor: colors.primary, padding: 12, marginVertical: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <HeroPic hero={hero} pose="wave" size={compact ? 52 : 70} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '800', fontSize: 17, color: colors.text }}>{name} — твой репетитор</Text>
          <Muted>{left === null ? 'Всегда на связи 24/7' : `Осталось сообщений сегодня: ${left}`}</Muted>
        </View>
        {onClose && (
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={{ fontSize: 22, color: colors.muted }}>✕</Text>
          </Pressable>
        )}
      </View>

      <ScrollView ref={scroll} style={{ maxHeight: compact ? 300 : 460 }} contentContainerStyle={{ paddingVertical: 4, gap: 8 }}>
        {msgs.length === 0 && (
          <View style={{ backgroundColor: colors.primarySoft, borderRadius: 16, padding: 12 }}>
            <Text style={{ color: colors.text, fontSize: 15 }}>
              Привет! Я {name} 👋 Спрашивай что угодно по учёбе. Я не буду просто давать ответы — зато помогу разобраться, чтобы ты сам всё понял!
            </Text>
          </View>
        )}
        {msgs.map((m) => (
          <View key={m.id} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '88%' }}>
            <View
              style={{
                backgroundColor: m.role === 'user' ? colors.primary : colors.primarySoft,
                borderRadius: 16,
                borderBottomRightRadius: m.role === 'user' ? 4 : 16,
                borderBottomLeftRadius: m.role === 'user' ? 16 : 4,
                paddingVertical: 8,
                paddingHorizontal: 12,
              }}
            >
              <Text selectable style={{ color: m.role === 'user' ? '#fff' : colors.text, fontSize: 15, lineHeight: 21 }}>{m.content}</Text>
            </View>
            {m.role === 'assistant' && (
              <Pressable onPress={() => speak(m.content)} style={{ alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 6 }}>
                <Text style={{ color: colors.primaryDark, fontSize: 13, fontWeight: '700' }}>🔊 Прослушать</Text>
              </Pressable>
            )}
          </View>
        ))}
        {busy && (
          <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8 }}>
            <ActivityIndicator color={colors.primary} />
            <Text style={{ color: colors.muted }}>{name} думает…</Text>
          </View>
        )}
      </ScrollView>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 6 }}>
        {quick.map((q) => (
          <Pressable key={q} onPress={() => send(q.replace(/^[^\p{L}]+/u, ''))} disabled={busy || off} style={{ borderRadius: 999, borderWidth: 1.5, borderColor: colors.primary, paddingVertical: 6, paddingHorizontal: 12, opacity: busy ? 0.5 : 1 }}>
            <Text style={{ color: colors.primaryDark, fontWeight: '600', fontSize: 13 }}>{q}</Text>
          </Pressable>
        ))}
      </View>

      {off ? (
        <Muted>Репетитор сейчас отдыхает. Загляни позже!</Muted>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Напиши вопрос…"
            placeholderTextColor={colors.muted}
            multiline
            maxLength={700}
            onSubmitEditing={() => send(text)}
            style={{ flex: 1, minHeight: 44, maxHeight: 110, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 10, fontSize: 16, color: colors.text, backgroundColor: colors.card }}
          />
          <Pressable onPress={() => send(text)} disabled={busy || !text.trim()} style={{ backgroundColor: colors.cta, borderRadius: 14, width: 48, height: 44, alignItems: 'center', justifyContent: 'center', opacity: busy || !text.trim() ? 0.5 : 1 }}>
            <Text style={{ fontSize: 20, color: '#fff' }}>➤</Text>
          </Pressable>
        </View>
      )}
      <ErrorText text={error} />
      {msgs.length > 0 && !compact && <Button title="🧹 Очистить переписку" kind="secondary" onPress={clear} />}
    </View>
  );
}
