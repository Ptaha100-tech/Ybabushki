import EmailVerify from '../EmailVerify';
import { RichText } from '../Art';
import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { api, errMsg, Stats, User } from '../api';
import { Button, Card, colors, ErrorText, Field, Heading, InfoText, Muted, Row, Screen, Title } from '../ui';

export default function ParentScreen({ user, onLogout, onTour, onUser }: { user: User; onLogout: () => void; onUser?: (u: User) => void; onTour?: () => void }) {
  const [children, setChildren] = useState<Stats[]>([]);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [tutorFor, setTutorFor] = useState<string | null>(null);
  const sendReport = async () => {
    setError('');
    setInfo('');
    try {
      const r = await api.reportNow();
      setInfo(!r.mail ? 'Почта на сервере ещё не настроена — письмо не отправлено.' : r.ok ? 'Отчёт отправлен на вашу почту.' : 'Нечего отправлять: добавьте ребёнка по коду.');
    } catch (e) {
      setError(errMsg(e));
    }
  };
  const toggleReports = async () => {
    setError('');
    try {
      const r = await api.setReports(!!user.reportsOff);
      onUser?.({ ...user, reportsOff: !r.enabled });
    } catch (e) {
      setError(errMsg(e));
    }
  };

  const load = useCallback(async () => {
    try {
      setChildren(await api.children());
    } catch (e) {
      setError(errMsg(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const link = async () => {
    setError('');
    setInfo('');
    try {
      const c = await api.linkChild(code);
      setInfo(`Ребёнок «${c.name}» добавлен`);
      setCode('');
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  const subscribe = async (studentId: string, plan: 'month' | 'year') => {
    setError('');
    setInfo('');
    try {
      const r = await api.subscribe(studentId, plan);
      setInfo(`Безлимит включён до ${new Date(r.until).toLocaleDateString('ru-RU')}`);
      load();
    } catch (e) {
      setError(errMsg(e));
    }
  };

  return (
    <Screen>
      <Title>Здравствуйте, {user.name}</Title>

      <Heading>Дети</Heading>
      {children.length === 0 && <Muted>Добавьте ребёнка по коду из его профиля.</Muted>}
      {children.map((c) => (
        <Card key={c.id}>
          <Heading>{c.name}</Heading>
          <Row>
            <Muted>Решено: {c.total}</Muted>
            <Muted>Верно: {c.accuracy}%</Muted>
            <Muted>⭐ {c.xp} XP</Muted>
            <Muted>🔥 {c.dayStreak} дн.</Muted>
          </Row>
          <Muted>
            {c.subscriptionUntil
              ? `Безлимит до ${new Date(c.subscriptionUntil).toLocaleDateString('ru-RU')}`
              : `Бесплатных заданий сегодня: ${c.remaining ?? 0}`}
          </Muted>
          <Button kind="secondary" title={tutorFor === c.id ? 'Скрыть отчёт репетитора' : '🧑‍🏫 Репетитор: портрет и переписка'} onPress={() => setTutorFor(tutorFor === c.id ? null : c.id)} />
          {tutorFor === c.id && <ChildTutor id={c.id} />}
          <Row>
            <Button title="Безлимит на месяц" onPress={() => subscribe(c.id, 'month')} />
            <Button kind="secondary" title="На год" onPress={() => subscribe(c.id, 'year')} />
          </Row>
        </Card>
      ))}

      <Heading>Добавить ребёнка</Heading>
      <Card>
        <Field label="Код ребёнка" value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="ABC123" />
        <ErrorText text={error} />
        <InfoText text={info} />
        <Button title="Добавить" onPress={link} disabled={!code.trim()} />
      </Card>

      {onUser && <EmailVerify user={user} onUser={onUser} />}
      <Heading>Письма об успехах</Heading>
      <Card>
        <Muted>Раз в неделю (по понедельникам) мы присылаем на вашу почту итоги: сколько заданий решил ребёнок, точность и темы для повторения.</Muted>
        <Button kind="secondary" title="Прислать отчёт сейчас" onPress={sendReport} />
        <Button
          kind="secondary"
          title={user.reportsOff ? 'Включить еженедельные письма' : 'Отключить еженедельные письма'}
          onPress={toggleReports}
        />
      </Card>
      {onTour && <Button kind="secondary" title="Показать обучение" onPress={onTour} />}
      <Button kind="secondary" title="Выйти" onPress={onLogout} />
    </Screen>
  );
}


type TutorView = Awaited<ReturnType<typeof api.parentTutor>>;

/** Что репетитор понял о ребёнке + переписка, чтобы родитель видел, о чём общается ребёнок. */
function ChildTutor({ id }: { id: string }) {
  const [d, setD] = useState<TutorView | null>(null);
  const [err, setErr] = useState('');
  const [showChat, setShowChat] = useState(false);
  useEffect(() => {
    api.parentTutor(id).then(setD).catch((e) => setErr(errMsg(e)));
  }, [id]);
  if (err) return <ErrorText text={err} />;
  if (!d) return <Muted>Загружаю…</Muted>;
  const p = d.profile;
  const block = (title: string, items: string[]) =>
    items.length > 0 && (
      <View style={{ marginTop: 8 }}>
        <Text style={{ fontWeight: '800', color: colors.text }}>{title}</Text>
        {items.map((x) => <Text key={x} style={{ color: colors.text }}>• {x}</Text>)}
      </View>
    );
  const days: Record<string, typeof d.messages> = {};
  for (const m of d.messages) (days[new Date(m.at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })] ??= []).push(m);
  return (
    <View style={{ marginVertical: 8, padding: 10, backgroundColor: colors.primarySoft, borderRadius: 14 }}>
      {d.total === 0 ? (
        <Muted>Ребёнок ещё не общался с репетитором. Как только начнёт — здесь появятся портрет, похвалы и переписка.</Muted>
      ) : (
        <>
          {p.parentNote ? <Text style={{ color: colors.text, fontSize: 15, lineHeight: 21 }}>📝 {p.parentNote}</Text> : <Muted>Репетитор ещё знакомится с ребёнком. Портрет появится после нескольких сообщений.</Muted>}
          {p.praise.length > 0 && (
            <View style={{ marginTop: 8 }}>
              <Text style={{ fontWeight: '800', color: colors.text }}>🌟 Чем репетитор хвалил ребёнка</Text>
              {p.praise.map((x, i) => <Text key={i} style={{ color: colors.text }}>• {x.text} <Text style={{ color: colors.muted }}>({new Date(x.at).toLocaleDateString('ru-RU')})</Text></Text>)}
            </View>
          )}
          {block('💪 Сильные стороны', p.strengths)}
          {block('🎯 Над чем работаем', p.weaknesses)}
          {block('❤️ Интересы', p.interests)}
          {block('📚 Темы для повторения по тренажёру', p.weakTopics)}
          {p.style ? <Text style={{ marginTop: 8, color: colors.text }}>🧩 <Text style={{ fontWeight: '800' }}>Что работает: </Text>{p.style}</Text> : null}
          {p.mood ? <Text style={{ marginTop: 6, color: colors.text }}>🙂 <Text style={{ fontWeight: '800' }}>Настроение: </Text>{p.mood}</Text> : null}
          {p.plan ? <Text style={{ marginTop: 6, color: colors.text }}>📋 <Text style={{ fontWeight: '800' }}>План: </Text>{p.plan}</Text> : null}
          <Muted>Сообщений от ребёнка: {d.total}{p.updatedAt ? ` · портрет обновлён ${new Date(p.updatedAt).toLocaleDateString('ru-RU')}` : ''}</Muted>
          <Button kind="secondary" title={showChat ? 'Скрыть переписку' : '💬 Показать переписку'} onPress={() => setShowChat(!showChat)} />
          {showChat &&
            Object.entries(days).map(([day, ms]) => (
              <View key={day} style={{ marginTop: 6 }}>
                <Text style={{ fontWeight: '800', color: colors.muted }}>{day}</Text>
                {ms.map((m) => (
                  <Text key={m.id} selectable style={{ color: m.role === 'user' ? colors.text : colors.muted, marginTop: 3 }}>
                    {m.role === 'user' ? '👦 ' : '🧑‍🏫 '}{m.content}
                  </Text>
                ))}
              </View>
            ))}
        </>
      )}
    </View>
  );
}
