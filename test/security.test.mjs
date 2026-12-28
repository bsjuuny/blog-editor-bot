// API 인증 회귀 시험. DB·텔레그램은 가짜로 바꾸고 외부 호출은 하지 않는다.
// 실행(Node 22.18+): node --test test/security.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire, registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));
const fake = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const FAKES = {
  '@/lib/db': fake('export const prisma = globalThis.__prisma;'),
  '@/lib/telegram': fake('export const sendMessage = async (...a) => globalThis.__sent.push(a);'),
};

registerHooks({
  resolve(specifier, context, next) {
    if (FAKES[specifier]) return { url: FAKES[specifier], shortCircuit: true };
    if (specifier === 'next/server') return { url: pathToFileURL(require.resolve('next/server')).href, shortCircuit: true };
    if (specifier.startsWith('@/')) {
      return { url: pathToFileURL(path.join(root, `${specifier.slice(2)}.ts`)).href, shortCircuit: true };
    }
    if (specifier.startsWith('./') && !path.extname(specifier) && context.parentURL?.endsWith('.ts')) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
});
const load = (file) => import(pathToFileURL(path.join(root, file)).href);

// 어느 시험도 실제 요청을 내보내지 않는다.
globalThis.fetch = async () => {
  throw new Error('시험에서 외부 요청 금지');
};
globalThis.__sent = [];
let upserts = 0;
globalThis.__prisma = { telegramChat: { upsert: async () => { upserts += 1; } } };

process.env.CRON_SECRET = 'synthetic-cron-secret';
process.env.ADMIN_TOKEN = 'synthetic-admin-token';
process.env.TELEGRAM_WEBHOOK_SECRET = 'synthetic-webhook-secret';

test('BE-01 인증 없는 API 요청은 401, 비밀값이 맞으면 통과', async () => {
  const { proxy } = await load('proxy.ts');
  const { NextRequest } = await import(pathToFileURL(require.resolve('next/server')).href).then((m) => m.default ?? m);
  const call = (headers = {}) => proxy(new NextRequest('http://localhost:3000/api/write-draft', { headers }));
  assert.equal((await call()).status, 401);
  assert.equal((await call({ 'x-cron-secret': 'wrong' })).status, 401);
  assert.equal((await call({ 'x-cron-secret': 'synthetic-cron-secret' })).status, 200);
});

const update = (chatId, text, secret = 'synthetic-webhook-secret') =>
  new Request('http://localhost:3000/api/telegram/webhook', {
    method: 'POST',
    headers: { 'x-telegram-bot-api-secret-token': secret },
    body: JSON.stringify({ message: { chat: { id: chatId }, text } }),
  });

test('BE-01 웹훅은 시크릿과 소유자 chat_id 가 모두 맞아야 한다', async () => {
  const { POST } = await load('app/api/telegram/webhook/route.ts');
  delete process.env.TELEGRAM_CHAT_ID;
  assert.equal((await POST(update(1, '/collect', 'bad'))).status, 401);
  await POST(update(1, '/collect'));
  process.env.TELEGRAM_CHAT_ID = '2';
  await POST(update(1, '/collect'));
  assert.equal(upserts, 0);
  assert.equal(globalThis.__sent.length, 0);
});

test('BE-01 봇 명령의 내부 호출에 인증 헤더가 실린다', async () => {
  const { POST } = await load('app/api/telegram/webhook/route.ts');
  process.env.TELEGRAM_CHAT_ID = '2';
  const realFetch = globalThis.fetch;
  let headers;
  let called;
  process.env.APP_BASE_URL = 'https://tunnel.example.test';
  globalThis.fetch = async (url, options) => {
    called = String(url);
    headers = options.headers;
    return new Response(JSON.stringify({ collected: 0, skipped: 0 }));
  };
  try {
    await POST(update(2, '/collect'));
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal(headers['x-cron-secret'], 'synthetic-cron-secret');
  assert.match(called, /^http:\/\/127\.0\.0\.1:/);
});

test('BE-01 서버는 이 PC 안에서만 듣는다', () => {
  assert.match(fs.readFileSync(path.join(root, 'ecosystem.config.js'), 'utf8'), /start -H 127\.0\.0\.1/);
});

test('BE-01 LLM 명령은 켜기 전에는 호출이 없고, 같은 update_id 는 한 번만 처리한다', async () => {
  const { POST } = await load('app/api/telegram/webhook/route.ts');
  process.env.TELEGRAM_CHAT_ID = '2';
  const send = (updateId, text) =>
    POST(new Request('http://localhost:3000/api/telegram/webhook', {
      method: 'POST',
      headers: { 'x-telegram-bot-api-secret-token': 'synthetic-webhook-secret' },
      body: JSON.stringify({ update_id: updateId, message: { chat: { id: 2 }, text } }),
    }));
  const realFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async () => {
    requests += 1;
    return new Response(JSON.stringify({ count: 1 }));
  };
  try {
    delete process.env.TELEGRAM_LLM_COMMANDS;
    globalThis.__sent.length = 0;
    await send(1, '/generate');
    await send(2, '/write N1');
    assert.equal(requests, 0);
    assert.ok(globalThis.__sent.every((m) => m[1].includes('설정으로 꺼져')));
    process.env.TELEGRAM_LLM_COMMANDS = 'true';
    await send(3, '/generate');
    await send(3, '/generate');
    assert.equal(requests, 1);
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.TELEGRAM_LLM_COMMANDS;
  }
});

