import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Адрес API. В вебе по умолчанию тот же домен (/api, проксирует nginx).
 * Для мобильного приложения задайте полный адрес: EXPO_PUBLIC_API_URL=https://ваш-домен/api
 */
const BASE = (process.env.EXPO_PUBLIC_API_URL ?? '/api').replace(/\/$/, '');

export type Role = 'student' | 'teacher' | 'parent' | 'admin';

export interface QuestItem { id: string; title: string; icon: string; target: number; reward: number; progress: number; claimed: boolean }
export interface QuestsData { coins: number; quests: QuestItem[] }
export interface ShopItemData { id: string; kind: 'frame' | 'title'; name: string; price: number; value: string; owned: boolean; equipped: boolean }
export interface ShopData { coins: number; frame: string | null; titleId: string | null; items: ShopItemData[] }
export interface LeaderRow { name: string; xp: number; me: boolean }
export interface Leaderboard { classroom: boolean; rows: LeaderRow[]; weekRows: LeaderRow[]; myWeekXp: number }

export interface AdminStats {
  users: { total: number; students: number; teachers: number; parents: number; admins: number; unverified: number; blocked: number; today: number; week: number; activeToday: number; activeWeek: number };
  attempts: { today: number; week: number; accuracyWeek: number; total: number };
  content: { topics: number; tasks: number; classes: number; subscriptions: number; games: number };
  regSeries: { d: string; n: number }[];
  actSeries: { d: string; n: number }[];
  system: { mail: boolean; uptimeH: number; node: string };
}
export interface AdminUserRow { id: string; email: string; name: string; role: Role; grade: number | null; xp: number; coins: number; dayStreak: number; emailVerified: boolean; blocked: boolean; createdAt: string; lastActiveDate: string | null }
export interface AdminUserDetail extends AdminUserRow {
  subscriptionUntil: string | null; gender: string | null; consentAt: string | null; attempts: number; correct: number; classroom: string | null; links: { name: string; email: string; role: string }[] }
export interface AdminTopic { id: string; title: string; grade: number; subject: string; slug: string | null; custom: boolean; hasTheory: boolean; tasks: number; attempts: number }

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  linkCode: string | null;
  classroomId: string | null;
  grade?: number | null;
  gender?: 'm' | 'f' | null;
  emailVerified?: boolean;
  coins?: number;
  reportsOff?: boolean;
  frame?: string | null;
  titleId?: string | null;
  xp: number;
  dayStreak: number;
}
export interface Topic {
  id: string;
  slug?: string | null;
  title: string;
  grade: number;
  subject: string;
  icon: string | null;
  block?: string | null;
  tasks?: number;
  level?: number | null;
}
export interface SubjectMeta {
  key: string;
  title: string;
  emoji: string;
  color: string;
  fromGrade: number;
  toGrade: number;
}
export interface Catalog {
  grade: number | null;
  subjects: SubjectMeta[];
  topics: Topic[];
}
export interface Badge {
  id: string;
  emoji: string;
  title: string;
  text: string;
  earned: boolean;
}
export interface LightningTask {
  id: string;
  type: 'choice' | 'number';
  prompt: string;
  options: string[] | null;
  answer: string;
}
export interface TaskDto {
  id: string;
  topicId: string;
  type: 'choice' | 'number' | 'text' | 'order' | 'match';
  prompt: string;
  options: string[] | null;
  items: string[] | null;
  lefts: string[] | null;
  rights: string[] | null;
  difficulty: number;
}
export interface NextTask {
  task: TaskDto;
  level: number;
  remaining: number | null;
}
export interface AnswerResult {
  correct: boolean;
  correctAnswer: string | null;
  explanation: string | null;
  hint: string | null;
  xp: number;
  dayStreak: number;
  level: number;
  remaining: number | null;
}
export interface Stats {
  id: string;
  name: string;
  grade?: number | null;
  level?: number;
  title?: string;
  avatar?: string;
  xpToNext?: number;
  progress?: number;
  badges?: Badge[];
  xp: number;
  dayStreak: number;
  total: number;
  correct: number;
  accuracy: number;
  remaining: number | null;
  subscriptionUntil: string | null;
}
export interface HomeworkItem {
  id: string;
  topicId: string;
  topicTitle: string;
  dueAt: string | null;
  done: number;
}
export interface ClassSummary {
  id: string;
  name: string;
  code: string;
  students: number;
}
export interface ClassDetail {
  id: string;
  name: string;
  code: string;
  students: { id: string; name: string; xp: number; total: number; correct: number; accuracy: number }[];
  topics: { topicId: string; title: string; total: number; correct: number }[];
  homework: { id: string; topicTitle: string; dueAt: string | null; createdAt: string }[];
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, code: string | undefined, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const errMsg = (e: unknown): string => (e instanceof Error ? e.message : 'Что-то пошло не так');

let token: string | null = null;

export async function loadToken(): Promise<string | null> {
  token = await AsyncStorage.getItem('token');
  return token;
}

export async function setToken(t: string | null): Promise<void> {
  token = t;
  if (t) await AsyncStorage.setItem('token', t);
  else await AsyncStorage.removeItem('token');
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Нет связи с сервером');
  }
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? 'Ошибка запроса';
    throw new ApiError(res.status, data?.code, message);
  }
  return data as T;
}

export const api = {
  mistakesCount: () => request<{ count: number }>('GET', '/me/mistakes'),
  nextMistake: (exclude?: string) => request<NextTask>('GET', `/me/mistakes/next${exclude ? `?exclude=${exclude}` : ''}`),
  theme: () => request<Record<string, unknown>>('GET', '/art/theme'),
  adminThemeSet: (t: unknown) => request<{ ok: boolean }>('POST', '/admin/theme', t),
  adminThemeReset: () => request<{ ok: boolean }>('DELETE', '/admin/theme'),
  tutorStatus: () => request<{ enabled: boolean; limit: number; left: number }>('GET', '/tutor/status'),
  tutorHistory: () => request<{ id: string; role: string; content: string }[]>('GET', '/tutor/history'),
  tutorStart: (hero: string) => request<{ reply: string | null }>('POST', '/tutor/start', { hero }),
  parentTutor: (childId: string) =>
    request<{
      profile: {
        strengths: string[]; weaknesses: string[]; interests: string[]; style: string; mood: string; plan: string; parentNote: string;
        praise: { text: string; at: string }[]; sessions: number; updatedAt: string | null; weakTopics: string[]; strongTopics: string[];
      };
      total: number;
      messages: { id: string; role: string; content: string; at: string }[];
    }>('GET', `/parent/children/${childId}/tutor`),
  tutorClear: () => request<{ ok: boolean }>('DELETE', '/tutor/history'),
  tutorChat: (b: { message: string; hero?: string; ctx?: unknown }) => request<{ reply: string; left: number; actions: { type: string; arg?: string }[] }>('POST', '/tutor/chat', b),
  adminTutor: () =>
    request<{
      settings: { enabled: boolean; model: string; freeDaily: number; subDaily: number };
      models: { id: string; name: string }[];
      configured: boolean; total: number; today: number; todayUsers: number;
      recent: { userId: string; name: string; n: number; last: string }[];
    }>('GET', '/admin/tutor'),
  adminTutorSettings: (b: { enabled?: boolean; model?: string; freeDaily?: number; subDaily?: number }) => request<unknown>('POST', '/admin/tutor/settings', b),
  adminTutorUser: (id: string) => request<{ id: string; role: string; content: string; at: string }[]>('GET', `/admin/tutor/user/${id}`),
  adminVideoModels: () => request<{ id: string; name: string }[]>('GET', '/admin/video/models'),
  adminVideoStart: (b: { prompt: string; model: string; duration?: number; aspectRatio?: string; resolution?: string; image?: string }) =>
    request<{ id: string }>('POST', '/admin/video', b),
  adminVideoStatus: (id: string) => request<{ status: string; error: string | null; cost: number | null }>('GET', `/admin/video/${id}`),
  adminVideoInstall: (id: string, key: string) => request<{ ok: boolean }>('POST', `/admin/video/${id}/install`, { key }),
  /** Скачать готовое видео для просмотра в админке (нужен вход), возвращает blob-ссылку (только web). */
  adminVideoBlobUrl: async (id: string): Promise<string> => {
    const r = await fetch(`${BASE}/admin/video/${id}/content`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!r.ok) throw new Error('Видео недоступно');
    return URL.createObjectURL(await r.blob());
  },
  adminImageStatus: () => request<{ configured: boolean }>('GET', '/admin/images/status'),
  adminImageModels: () => request<{ id: string; name: string }[]>('GET', '/admin/images/models'),
  adminImage: (b: { prompt: string; model: string; aspectRatio?: string; background?: string; n?: number; refs?: string[] }) =>
    request<{ images: { b64: string; mediaType: string }[]; cost: number | null; balance: number | null }>('POST', '/admin/images', b),
  adminArtSet: (key: string, data: string) => request<{ ok: boolean }>('POST', '/admin/art', { key, data }),
  adminArtRemove: (key: string) => request<{ ok: boolean }>('DELETE', `/admin/art?key=${encodeURIComponent(key)}`),
  adminStats: () => request<AdminStats>('GET', '/admin/stats'),
  adminUsers: (q: string, role: string, page: number) =>
    request<{ total: number; page: number; rows: AdminUserRow[] }>('GET', `/admin/users?q=${encodeURIComponent(q)}&role=${role}&page=${page}`),
  adminUser: (id: string) => request<AdminUserDetail>('GET', `/admin/users/${id}`),
  adminBlock: (id: string, blocked: boolean) => request<{ ok: boolean }>('POST', `/admin/users/${id}/block`, { blocked }),
  adminRole: (id: string, role: Role) => request<{ ok: boolean }>('POST', `/admin/users/${id}/role`, { role }),
  adminVerify: (id: string) => request<{ ok: boolean }>('POST', `/admin/users/${id}/verify`),
  adminCoins: (id: string, delta: number) => request<{ ok: boolean; coins: number }>('POST', `/admin/users/${id}/coins`, { delta }),
  adminPassword: (id: string) => request<{ password: string }>('POST', `/admin/users/${id}/password`),
  adminGrant: (id: string, days: number) => request<{ ok: boolean; until: string }>('POST', `/admin/users/${id}/subscription`, { days }),
  adminRevoke: (id: string) => request<{ ok: boolean }>('DELETE', `/admin/users/${id}/subscription`),
  adminDelete: (id: string) => request<{ ok: boolean }>('DELETE', `/admin/users/${id}`),
  adminTopics: (q: string) => request<AdminTopic[]>('GET', `/admin/topics?q=${encodeURIComponent(q)}`),
  adminBroadcast: (b: { subject: string; text: string; audience: string; dryRun: boolean }) =>
    request<{ count: number; started: boolean }>('POST', '/admin/broadcast', b),
  register: (b: { email: string; password: string; name: string; role: Role; grade?: number; gender: 'm' | 'f'; consent: boolean }) =>
    request<{ token: string; user: User }>('POST', '/auth/register', b),
  forgot: (email: string) => request<{ ok: boolean; mail: boolean }>('POST', '/auth/forgot', { email }),
  reset: (b: { email: string; code: string; password: string }) => request<{ token: string; user: User }>('POST', '/auth/reset', b),
  verifySend: () => request<{ ok: boolean; mail: boolean }>('POST', '/auth/verify/send'),
  verify: (code: string) => request<User>('POST', '/auth/verify', { code }),
  login: (b: { email: string; password: string }) => request<{ token: string; user: User }>('POST', '/auth/login', b),
  me: () => request<User>('GET', '/auth/me'),
  updateProfile: (b: { gender?: 'm' | 'f'; grade?: number }) =>
    request<{ gender: 'm' | 'f' | null; grade: number | null }>('PATCH', '/me/profile', b),

  topics: () => request<Topic[]>('GET', '/topics'),
  catalog: () => request<Catalog>('GET', '/catalog'),
  lightning: (subject?: string, grade?: number, mode?: string) => {
    const q = new URLSearchParams();
    if (mode) q.set('mode', mode);
    if (subject) q.set('subject', subject);
    if (grade) q.set('grade', String(grade));
    return request<{ tasks: LightningTask[] }>('GET', `/games/lightning?${q.toString()}`);
  },
  memory: (subject?: string, grade?: number) => {
    const q = new URLSearchParams();
    if (subject) q.set('subject', subject);
    if (grade) q.set('grade', String(grade));
    return request<{ pairs: [string, string][] }>('GET', `/games/memory?${q.toString()}`);
  },
  gameResult: (game: 'lightning' | 'memory' | 'balloons' | 'truefalse' | 'words' | 'baskets' | 'count', score: number) =>
    request<{ xp: number; totalXp: number; dailyCapReached: boolean }>('POST', '/games/result', { game, score }),
  leaderboard: () =>
    request<Leaderboard>('GET', '/me/leaderboard'),
  quests: () => request<QuestsData>('GET', '/me/quests'),
  claimQuest: (id: string) => request<{ coins: number; reward: number }>('POST', `/me/quests/${id}/claim`),
  shop: () => request<ShopData>('GET', '/shop'),
  buyItem: (id: string) => request<ShopData>('POST', `/shop/${id}/buy`),
  equipItem: (id: string) => request<ShopData>('POST', `/shop/${id}/equip`),
  reportNow: () => request<{ ok: boolean; mail: boolean }>('POST', '/parent/report-now'),
  setReports: (enabled: boolean) => request<{ enabled: boolean }>('POST', '/parent/reports', { enabled }),
  myTopics: () => request<{ id: string; title: string; grade: number; subject: string; tasks: number }[]>('GET', '/teacher/topics'),
  createMyTopic: (b: { title: string; grade: number; subject: string; text: string }) =>
    request<{ id: string; title: string; tasks: number }>('POST', '/teacher/topics', b),
  deleteMyTopic: (id: string) => request<{ ok: boolean }>('DELETE', `/teacher/topics/${id}`),
  theory: (topicId: string) => request<{ theory: string | null }>('GET', `/topics/${topicId}/theory`),
  weakTopics: () => request<(Topic & { total: number; accuracy: number })[]>('GET', '/me/weak'),
  nextTask: (topicId: string, homeworkId?: string, exclude?: string) => {
    const q = new URLSearchParams();
    if (homeworkId) q.set('homeworkId', homeworkId);
    if (exclude) q.set('exclude', exclude);
    const qs = q.toString();
    return request<NextTask>('GET', `/topics/${topicId}/next${qs ? `?${qs}` : ''}`);
  },
  answer: (taskId: string, answer: string, homeworkId?: string) =>
    request<AnswerResult>('POST', `/tasks/${taskId}/answer`, { answer, homeworkId }),
  stats: () => request<Stats>('GET', '/me/stats'),
  myHomework: () => request<HomeworkItem[]>('GET', '/me/homework'),
  joinClass: (code: string) => request<{ id: string; name: string }>('POST', '/classes/join', { code }),

  myClasses: () => request<ClassSummary[]>('GET', '/classes'),
  createClass: (name: string) => request<ClassSummary>('POST', '/classes', { name }),
  classDetail: (id: string) => request<ClassDetail>('GET', `/classes/${id}`),
  assignHomework: (classId: string, topicId: string) =>
    request<{ id: string; topicTitle: string }>('POST', `/classes/${classId}/homework`, { topicId }),

  linkChild: (code: string) => request<{ id: string; name: string }>('POST', '/parent/link', { code }),
  children: () => request<Stats[]>('GET', '/parent/children'),
  subscribe: (studentId: string, plan: 'month' | 'year') =>
    request<{ studentId: string; until: string }>('POST', '/parent/subscribe', { studentId, plan }),
};
