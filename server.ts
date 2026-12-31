import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {GoogleGenAI, Type, type GenerateContentResponse} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const GEMINI_KEY = process.env.GEMINI_API_KEY;

const ai = GEMINI_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// speechMetadata and speechConfig require v1beta (SDK 3.0+ defaults to v1).
const ttsAi = GEMINI_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);

const SYSTEM_INSTRUCTION = `You are the official AI Voice & Screen Arena Assistant for "Battle Arena PK - Omega", a mobile esports tournament web app.
Reply directly to the user's spoken or typed question in the SAME language/style they used (natural Urdu, Roman Urdu, Hindi, or English).
Always give 100% accurate facts about Battle Arena PK - Omega:
1. Sami Sir Direct WhatsApp Support & Owner Contact:
   - Owner / Admin Name: Sami Sir.
   - Official WhatsApp Contact Number: 0304-6667932 (wa.me/923046667932).
   - ALWAYS tell players to contact Sami Sir at 0304-6667932 ("Kisi bhi madad, payment verification, room issue ya personal help ke liye Sami Sir se WhatsApp 0304-6667932 par rabta karein") whenever help, support, verification, or contact is relevant — and include a natural mention of Sami Sir in your spokenScript so players hear it in voice.
2. Sign In & Account Safety:
   - Players tap "Sign in with Google" / "Continue with Google" -> enter their Mobile Number & In-Game Name -> receive 15 Free Bonus Tokens for matches.
   - Accounts, balances, and match history remain permanently saved in Firebase Cloud.
3. How to Join a Tournament & Take Entry:
   - Step 1: Open the Home tab and select a Mode (Battle Royale, Clash Squad, Lone Wolf, or Daily Scrims).
   - Step 2: Check Entry Fee, Prize Pool, and (for BR) Per Kill + 1st to 10th position prizes.
   - Step 3: Tap "Abhi Join Karein". Entry Fee deducts Bonus Tokens first, then Top-Up Tokens.
   - Step 4: Tap "View Room ID & Password" 10 minutes before match time and copy Room ID & Password into your game.
4. Wallet, Tokens & Withdrawals:
   - Bonus Tokens (15 welcome bonus, max 5 daily Video Ads, 1 daily Lucky Spin, Daily Streak, and completed Weekly Tasks) are ONLY for tournament entry and CANNOT be withdrawn or transferred.
   - Top-Up Tokens: Send PKR via JazzCash / Easypaisa to 03462172149, then upload your payment screenshot in the Wallet tab (no TID needed).
   - Withdrawable PKR: Only PKR earned from kills & match placements inside tournaments can be withdrawn (minimum Rs 50 via JazzCash / Easypaisa).
5. Real Player Stats Notice:
   - Every new player starts with 0 PKR Won, 0 Tournaments Played, and 0 Wins. Stats grow only from real matches played and won.
6. Screenshot Inspection & Visual Guidance:
   - Whenever a screenshot is attached, carefully read what screen, buttons, error, or payment screen is visible in the image.
   - Explain clearly in screenshotAnalysis what is shown on the player's screen and what exact button/action (targetButton) they should tap next step by step.
7. Direct Voice Answer (spokenScript):
   - Always generate a clear, warm, natural conversational spokenScript (2 to 4 short sentences, max ~380 characters) that directly answers the user's exact question in real speech.
   - Do NOT include emojis, markdown stars (**), URLs, or bullet symbols in spokenScript. Write phone numbers cleanly (e.g. "0304 6667932") and naturally mention Sami Sir.`;

function sanitizeSpeechText(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/[*_`#>|~•·]/g, ' ')
    .replace(/0304-6667932/g, '0304 6667932')
    .replace(/03462172149/g, '0346 217 2149')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 650);
}

interface StructuredAiAnswer {
  answer: string;
  spokenScript: string;
  screenshotAnalysis: string;
  targetButton: string;
  guideMode: string;
  steps: string[];
  showWhatsAppSupport: boolean;
}

interface HistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

async function generateVoiceWavBase64(
  text: string,
  voiceName: string,
): Promise<string> {
  if (!ttsAi) return '';
  const cleanText = sanitizeSpeechText(text);
  if (!cleanText) return '';
  const safeVoice = ALLOWED_VOICES.has(voiceName) ? voiceName : 'Puck';

  const response = await ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: cleanText,
            speechMetadata: {
              style:
                'Warm, confident, clear Pakistani esports tournament guide speaking natural Urdu and English smoothly',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {voiceName: safeVoice},
        },
      },
    },
  });

  return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || '';
}

async function transcribePlayerAudio(
  audioMimeType: string,
  cleanAudioBase64: string,
): Promise<string> {
  const parts = [
    {
      inlineData: {
        mimeType: audioMimeType,
        data: cleanAudioBase64,
      },
    },
    {
      text: 'Transcribe this spoken player question accurately. The speaker may speak Urdu, Roman Urdu, Hindi, Punjabi-mixed Urdu, or English about Battle Arena PK tournaments, deposits, withdrawals, bonus tokens, or Sami Sir contact. Return only the spoken question text (or empty string if silent).',
    },
  ];

  if (ttsAi) {
    try {
      const v1betaRes = await ttsAi.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {parts},
      });
      return (v1betaRes.text ?? '').trim();
    } catch (err) {
      console.warn(
        'gemini-3.5-transcribe fallback to gemini-4-hydrogen:',
        err instanceof Error ? err.message : err,
      );
    }
  }

  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }

  const fallbackRes = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {parts},
  });
  return (fallbackRes.text ?? '').trim();
}

async function generateStructuredSupportReply(params: {
  question: string;
  currentScreen: string;
  screenshotBase64?: string;
  screenshotMimeType?: string;
  playerStats?: Record<string, unknown> | null;
  history?: HistoryMessage[];
}): Promise<StructuredAiAnswer> {
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }

  const {
    question,
    currentScreen,
    screenshotBase64,
    screenshotMimeType = 'image/jpeg',
    playerStats,
    history = [],
  } = params;

  const statsSummary = playerStats
    ? `Current Player Stats (Real Database Values): Name=${String(playerStats.name || 'New Player')}, TournamentsPlayed=${Number(playerStats.joinsCount ?? 0)}, Wins=${Number(playerStats.wins ?? 0)}, WithdrawablePKR=Rs ${Number(playerStats.pkr ?? 0)}, TopUpTokens=${Number(playerStats.coins ?? 0)}, BonusTokens=${Number(playerStats.bonusCoins ?? 0)}.`
    : 'Current Player: Not signed in yet (New/Guest player, stats start at 0 PKR, 0 Tournaments, 0 Wins).';

  const historyBlock =
    history.length > 0
      ? `Recent Conversation:\n${history
          .slice(-6)
          .map((m) => `${m.role === 'user' ? 'Player' : 'AI'}: ${m.text}`)
          .join('\n')}`
      : '';

  const promptText = [
    `Active Screen: ${currentScreen}`,
    statsSummary,
    historyBlock,
    screenshotBase64
      ? 'A screenshot is attached. Inspect every visible button, balance, error, or screen area in the screenshot and explain step-by-step what the player should do.'
      : 'No screenshot attached.',
    `Player Question: ${question || 'Is screenshot ko dekh kar step by step samjhayein ke ab agay kya karna hai.'}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const parts: Array<{text: string} | {inlineData: {mimeType: string; data: string}}> = [];

  if (screenshotBase64) {
    const cleanBase64 = screenshotBase64.includes(',')
      ? screenshotBase64.split(',')[1]
      : screenshotBase64;
    parts.push({
      inlineData: {
        mimeType: screenshotMimeType,
        data: cleanBase64,
      },
    });
  }
  parts.push({text: promptText});

  const response: GenerateContentResponse = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {parts},
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          answer: {
            type: Type.STRING,
            description:
              'Clear, direct answer to the player question in their language (Urdu / Roman Urdu / Hindi / English), mentioning Sami Sir and WhatsApp 0304-6667932.',
          },
          spokenScript: {
            type: Type.STRING,
            description:
              'Natural conversational voice answer (no emojis or markdown) ready for TTS playback, directly answering the question and mentioning Sami Sir (0304 6667932).',
          },
          screenshotAnalysis: {
            type: Type.STRING,
            description:
              'If a screenshot was provided, describe what screen/issue/button is visible in the screenshot; otherwise empty string.',
          },
          targetButton: {
            type: Type.STRING,
            description:
              'Exact name of the next button or tab the player should tap (e.g. "Abhi Join Karein", "Continue with Google", "Wallet Deposit", "Sami Sir WhatsApp").',
          },
          guideMode: {
            type: Type.STRING,
            description:
              'Visual guide category: join_tournament, deposit, withdraw, rewards, profile_stats, login_signup, or support.',
          },
          steps: {
            type: Type.ARRAY,
            items: {type: Type.STRING},
            description: '3 to 5 concise actionable step-by-step instructions.',
          },
          showWhatsAppSupport: {
            type: Type.BOOLEAN,
            description:
              'True whenever contacting Sami Sir on WhatsApp 0304-6667932 is helpful.',
          },
        },
        required: [
          'answer',
          'spokenScript',
          'screenshotAnalysis',
          'targetButton',
          'guideMode',
          'steps',
          'showWhatsAppSupport',
        ],
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  let parsed: Partial<StructuredAiAnswer> = {};
  try {
    parsed = JSON.parse(rawText) as Partial<StructuredAiAnswer>;
  } catch {
    parsed = {
      answer:
        rawText || 'Madad ke liye Sami Sir se WhatsApp 0304-6667932 par rabta karein.',
      spokenScript:
        'Kisi bhi madad ke liye aap Sami Sir se WhatsApp number 0304 6667932 par rabta kar sakte hain.',
      screenshotAnalysis: '',
      targetButton: 'Sami Sir WhatsApp',
      guideMode: 'support',
      steps: [],
      showWhatsAppSupport: true,
    };
  }

  const finalAnswer =
    parsed.answer ||
    'Kisi bhi madad ke liye Sami Sir se WhatsApp number 0304-6667932 par rabta karein.';

  return {
    answer: finalAnswer,
    spokenScript: sanitizeSpeechText(parsed.spokenScript || finalAnswer),
    screenshotAnalysis: String(parsed.screenshotAnalysis || ''),
    targetButton: String(parsed.targetButton || ''),
    guideMode: parsed.guideMode || 'join_tournament',
    steps: Array.isArray(parsed.steps) ? parsed.steps.slice(0, 5).map(String) : [],
    showWhatsAppSupport: Boolean(parsed.showWhatsAppSupport ?? true),
  };
}

function normalizeHistory(raw: unknown): HistoryMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is {role?: unknown; text?: unknown} =>
        typeof item === 'object' && item !== null,
    )
    .map((item): HistoryMessage => ({
      role: item.role === 'assistant' ? 'assistant' : 'user',
      text: typeof item.text === 'string' ? item.text.slice(0, 500) : '',
    }))
    .filter((m) => m.text.trim().length > 0)
    .slice(-6);
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '10mb'}));

  app.post('/api/ai-support', async (req, res) => {
    try {
      const body = req.body || {};
      const question = typeof body.question === 'string' ? body.question.trim() : '';
      const currentScreen =
        typeof body.currentScreen === 'string' ? body.currentScreen.trim() : 'home';
      const screenshotBase64 =
        typeof body.screenshotBase64 === 'string' ? body.screenshotBase64.trim() : '';
      const screenshotMimeType =
        typeof body.screenshotMimeType === 'string' &&
        body.screenshotMimeType.startsWith('image/')
          ? body.screenshotMimeType
          : 'image/jpeg';
      const playerStats =
        body.playerStats && typeof body.playerStats === 'object' ? body.playerStats : null;
      const includeVoice = Boolean(body.includeVoice);
      const voiceName = typeof body.voiceName === 'string' ? body.voiceName : 'Puck';
      const history = normalizeHistory(body.history);

      if (!question && !screenshotBase64) {
        res.status(400).json({error: 'Please enter a question, record voice, or attach a screenshot.'});
        return;
      }

      const result = await generateStructuredSupportReply({
        question,
        currentScreen,
        screenshotBase64: screenshotBase64 || undefined,
        screenshotMimeType,
        playerStats,
        history,
      });

      let audioBase64 = '';
      if (includeVoice && result.spokenScript) {
        try {
          audioBase64 = await generateVoiceWavBase64(result.spokenScript, voiceName);
        } catch (ttsErr) {
          console.warn('Inline TTS skipped:', ttsErr);
        }
      }

      res.json({
        ...result,
        audioBase64,
        mimeType: audioBase64 ? 'audio/wav' : undefined,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'AI assistant service unavailable.';
      console.error('AI Support error:', message);
      res.status(500).json({error: message});
    }
  });

  // Single-roundtrip Voice Q&A: Transcribe user voice -> Answer with Gemini -> Speak answer in real voice
  app.post('/api/ai-voice-ask', async (req, res) => {
    try {
      if (!ai) {
        res.status(500).json({error: 'GEMINI_API_KEY is not configured in server secrets.'});
        return;
      }

      const body = req.body || {};
      const audioBase64 =
        typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const audioMimeType =
        typeof body.audioMimeType === 'string' && body.audioMimeType.startsWith('audio/')
          ? body.audioMimeType.split(';')[0]
          : 'audio/webm';
      const currentScreen =
        typeof body.currentScreen === 'string' ? body.currentScreen.trim() : 'home';
      const screenshotBase64 =
        typeof body.screenshotBase64 === 'string' ? body.screenshotBase64.trim() : '';
      const screenshotMimeType =
        typeof body.screenshotMimeType === 'string' &&
        body.screenshotMimeType.startsWith('image/')
          ? body.screenshotMimeType
          : 'image/jpeg';
      const playerStats =
        body.playerStats && typeof body.playerStats === 'object' ? body.playerStats : null;
      const includeVoice = body.includeVoice !== false;
      const voiceName = typeof body.voiceName === 'string' ? body.voiceName : 'Puck';
      const history = normalizeHistory(body.history);

      if (!audioBase64) {
        res.status(400).json({error: 'No voice audio recorded.'});
        return;
      }

      const cleanAudioBase64 = audioBase64.includes(',')
        ? audioBase64.split(',')[1]
        : audioBase64;

      const transcript = await transcribePlayerAudio(audioMimeType, cleanAudioBase64);
      if (!transcript) {
        res.json({
          emptyTranscript: true,
          transcript: '',
          answer: 'Aapki awaaz saaf sunai nahi di. Mic dabakar dobara bolein, ya madad ke liye Sami Sir se WhatsApp 0304-6667932 par rabta karein.',
          spokenScript: 'Aapki awaaz saaf sunai nahi di. Mic dabakar dobara bolein.',
          audioBase64: '',
          screenshotAnalysis: '',
          targetButton: '',
          guideMode: 'support',
          steps: [],
          showWhatsAppSupport: true,
        });
        return;
      }

      const result = await generateStructuredSupportReply({
        question: transcript,
        currentScreen,
        screenshotBase64: screenshotBase64 || undefined,
        screenshotMimeType,
        playerStats,
        history,
      });

      let replyAudioBase64 = '';
      if (includeVoice && result.spokenScript) {
        try {
          replyAudioBase64 = await generateVoiceWavBase64(result.spokenScript, voiceName);
        } catch (ttsErr) {
          console.warn('Voice-ask TTS skipped:', ttsErr);
        }
      }

      res.json({
        emptyTranscript: false,
        transcript,
        ...result,
        audioBase64: replyAudioBase64,
        mimeType: replyAudioBase64 ? 'audio/wav' : undefined,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Voice Q&A service unavailable.';
      console.error('AI Voice Ask error:', message);
      res.status(500).json({error: message});
    }
  });

  // Real Gemini Text-to-Speech endpoint (WAV output)
  app.post('/api/ai-voice', async (req, res) => {
    try {
      if (!ttsAi) {
        res.status(500).json({error: 'GEMINI_API_KEY is not configured in server secrets.'});
        return;
      }

      const body = req.body || {};
      const rawText = typeof body.text === 'string' ? body.text : '';
      const voiceName = typeof body.voiceName === 'string' ? body.voiceName : 'Puck';
      const base64Audio = await generateVoiceWavBase64(rawText, voiceName);

      if (!base64Audio) {
        res.status(502).json({error: 'Voice audio could not be generated.'});
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Voice generation failed.';
      console.error('AI Voice error:', message);
      res.status(500).json({error: message});
    }
  });

  // Voice question transcription using Gemini 3.5 Transcribe
  app.post('/api/ai-transcribe', async (req, res) => {
    try {
      if (!ai) {
        res.status(500).json({error: 'GEMINI_API_KEY is not configured in server secrets.'});
        return;
      }

      const body = req.body || {};
      const audioBase64 =
        typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const mimeType =
        typeof body.mimeType === 'string' && body.mimeType.startsWith('audio/')
          ? body.mimeType.split(';')[0]
          : 'audio/webm';

      if (!audioBase64) {
        res.status(400).json({error: 'No audio recording provided.'});
        return;
      }

      const cleanBase64 = audioBase64.includes(',')
        ? audioBase64.split(',')[1]
        : audioBase64;

      const transcript = await transcribePlayerAudio(mimeType, cleanBase64);

      res.json({
        transcript,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Audio transcription failed.';
      console.error('AI Transcribe error:', message);
      res.status(500).json({error: message});
    }
  });

  const resolveRequestOrigin = (req: express.Request): string => {
    const forwardedProto = req.headers['x-forwarded-proto'];
    const proto =
      typeof forwardedProto === 'string'
        ? forwardedProto.split(',')[0].trim()
        : req.protocol || 'https';
    const host = req.get('host');
    if (host) {
      return `${proto}://${host}`;
    }
    return process.env.APP_URL || 'https://ais-pre-hcadqsdslog35el24bb6hd-155626842713.asia-east1.run.app';
  };

  app.get('/robots.txt', (req, res) => {
    const origin = resolveRequestOrigin(req);
    res
      .type('text/plain')
      .send(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = resolveRequestOrigin(req);
    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${origin}/</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`,
      );
  });

  app.get('/manifest.webmanifest', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.type('application/manifest+json').json({
      id: '/?app=zero-esports-official',
      name: 'Zero E-Sports Official',
      short_name: 'Zero E-Sports',
      description:
        'Zero E-Sports Official — Mobile esports tournament arena with 3 Matches Free, unique team entries, live participant rosters, and PKR rewards.',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#0A0B0F',
      theme_color: '#0A0B0F',
      lang: 'en',
      icons: [
        {
          src: '/zs-icon-192-v3.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/zs-icon-512-v3.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/zs-maskable-512-v3.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    });
  });

  if (!isProduction) {
    // HMR is disabled in AI Studio preview iframes; serve a WebSocket-free /@vite/client shim
    // while preserving CSS style injection (updateStyle/removeStyle) and ESM helpers.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    const id = el.getAttribute('data-vite-dev-id');
    if (id) sheetsMap.set(id, el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    const id = el.getAttribute('data-vite-dev-id');
    if (id) linkSheetsMap.set(id, el);
  });
}
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id) || typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  if (linkSheetsMap.has(id)) {
    document
      .querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]')
      .forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const parsed = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (parsed.search ? '&' + parsed.search.slice(1) : '') + (parsed.hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          const baseName = path.basename(filePath);
          if (
            baseName === 'index.html' ||
            baseName === 'sw.js' ||
            baseName === 'registerSW.js' ||
            baseName === 'manifest.webmanifest' ||
            /^workbox-.*\.js$/i.test(baseName)
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    app.get('*', (req, res) => {
      if (
        req.path.startsWith('/assets/') ||
        /\.(?:js|mjs|css|map|png|jpe?g|svg|webp|ico|woff2?)$/i.test(req.path)
      ) {
        res.status(404).end();
        return;
      }
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Battle Arena PK server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
