import React, {useCallback, useEffect, useRef, useState} from 'react';
import {toJpeg} from 'html-to-image';
import {
  Bot,
  Camera,
  CheckCircle2,
  Copy,
  Gift,
  MessageCircle,
  Mic,
  MonitorSmartphone,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trophy,
  User,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import {
  MERCHANT_JAZZCASH_NUMBER,
  WHATSAPP_SUPPORT_DISPLAY,
  WHATSAPP_SUPPORT_LINK,
  WHATSAPP_SUPPORT_NUMBER,
} from '../data/initialData';
import type {AppPage, UserAccount} from '../types';

interface AIAssistantModalProps {
  open: boolean;
  onClose: () => void;
  currentScreen: AppPage;
  user: UserAccount | null;
  joinsCount: number;
  onCopy: (value: string, label: string) => Promise<void> | void;
}

interface AiReply {
  id: string;
  userText: string;
  isVoiceInput: boolean;
  answer: string;
  spokenScript: string;
  audioBase64: string;
  screenshotAnalysis: string;
  targetButton: string;
  guideMode: string;
  steps: string[];
  showWhatsAppSupport: boolean;
}

const QUICK_PROMPTS = [
  'Tournament kaise join karein aur entry kaise lein?',
  'Video reward aur Lucky Spin kitni baar milta hai?',
  'Deposit aur Withdraw kaise karein?',
  'Sami Sir se rabta aur WhatsApp number chahiye',
];

function renderVisualScreenGuide(guideMode: string) {
  if (guideMode === 'deposit') {
    return (
      <div className="mt-3 rounded-xl border border-emerald-500/35 bg-[#0F1714] p-3.5">
        <div className="flex items-center justify-between text-xs font-extrabold text-emerald-400">
          <span>Visual Screen Guide · Wallet Deposit</span>
          <Wallet className="h-4 w-4" />
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
          <div className="rounded-lg border border-white/10 bg-[#171A24] p-2 text-zinc-200">
            1. Wallet Tab Kholen
          </div>
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 p-2 text-emerald-300">
            2. {MERCHANT_JAZZCASH_NUMBER} par Bhejein
          </div>
          <div className="rounded-lg border border-[#FF6B00]/50 bg-[#FF6B00]/20 p-2 text-white">
            3. Screenshot Upload
          </div>
        </div>
      </div>
    );
  }

  if (guideMode === 'withdraw') {
    return (
      <div className="mt-3 rounded-xl border border-amber-500/35 bg-[#19150E] p-3.5">
        <div className="flex items-center justify-between text-xs font-extrabold text-amber-300">
          <span>Visual Screen Guide · Withdraw Winnings</span>
          <Wallet className="h-4 w-4" />
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
          <div className="rounded-lg border border-white/10 bg-[#171A24] p-2 text-zinc-200">
            1. Match Kills / Wins PKR
          </div>
          <div className="rounded-lg border border-amber-500/35 bg-amber-500/15 p-2 text-amber-300">
            2. Bonus Tokens Entry Only
          </div>
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 p-2 text-emerald-300">
            3. Min Rs 50 Withdraw
          </div>
        </div>
      </div>
    );
  }

  if (guideMode === 'rewards') {
    return (
      <div className="mt-3 rounded-xl border border-amber-500/35 bg-[#17131D] p-3.5">
        <div className="flex items-center justify-between text-xs font-extrabold text-amber-300">
          <span>Visual Screen Guide · Free Bonus Rewards</span>
          <Gift className="h-4 w-4" />
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
          <div className="rounded-lg border border-white/10 bg-[#1B1E2B] p-2 text-zinc-200">
            1. Tasks Tab Kholen
          </div>
          <div className="rounded-lg border border-[#FF6B00]/40 bg-[#FF6B00]/15 p-2 text-amber-200">
            2. Watch Ad (5/Day) · Spin (1/Day)
          </div>
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 p-2 text-emerald-300">
            3. Match Entry Me Use Karein
          </div>
        </div>
      </div>
    );
  }

  if (guideMode === 'login_signup') {
    return (
      <div className="mt-3 rounded-xl border border-[#FF6B00]/40 bg-[#171312] p-3.5">
        <div className="flex items-center justify-between text-xs font-extrabold text-[#FF8A3D]">
          <span>Visual Screen Guide · Google Sign In</span>
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
          <div className="rounded-lg border border-[#FF6B00]/60 bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] p-2 text-white">
            1. Sign In with Google
          </div>
          <div className="rounded-lg border border-white/10 bg-[#1B1E2B] p-2 text-zinc-200">
            2. Number + IGN Likhein
          </div>
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 p-2 text-emerald-300">
            3. 15 Free Bonus Tokens
          </div>
        </div>
      </div>
    );
  }

  if (guideMode === 'profile_stats') {
    return (
      <div className="mt-3 rounded-xl border border-sky-500/35 bg-[#101620] p-3.5">
        <div className="flex items-center justify-between text-xs font-extrabold text-sky-300">
          <span>Visual Screen Guide · Profile &amp; Real Stats</span>
          <User className="h-4 w-4" />
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
          <div className="rounded-lg border border-white/10 bg-[#1B1E2B] p-2 text-zinc-200">
            1. New ID = 0 PKR &amp; 0 Wins
          </div>
          <div className="rounded-lg border border-sky-500/40 bg-sky-500/15 p-2 text-sky-200">
            2. Change DP / IGN Save
          </div>
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 p-2 text-emerald-300">
            3. Khel Kar Stats Barhein
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-[#FF6B00]/40 bg-[#161311] p-3.5">
      <div className="flex items-center justify-between text-xs font-extrabold text-[#FF8A3D]">
        <span>Visual Screen Guide · Tournament Entry</span>
        <Trophy className="h-4 w-4" />
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2 text-center text-[11px] font-bold sm:grid-cols-4">
        <div className="rounded-lg border border-white/10 bg-[#1B1E2B] p-2 text-zinc-200">
          1. Mode Chunein (BR / CS / LW)
        </div>
        <div className="rounded-lg border border-white/10 bg-[#1B1E2B] p-2 text-zinc-200">
          2. Entry Fee Dekhein
        </div>
        <div className="rounded-lg border border-[#FF6B00]/60 bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] p-2 text-white">
          3. Abhi Join Karein
        </div>
        <div className="rounded-lg border border-emerald-500/45 bg-emerald-500/15 p-2 text-emerald-300">
          4. View Room ID &amp; Pass
        </div>
      </div>
    </div>
  );
}

async function compressScreenshotFile(file: File): Promise<{
  base64: string;
  mimeType: string;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read screenshot'));
      image.src = objectUrl;
    });
    const maxWidth = 960;
    const scale = Math.min(1, maxWidth / Math.max(1, img.width));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return {base64: '', mimeType: 'image/jpeg'};
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return {
      base64: canvas.toDataURL('image/jpeg', 0.8),
      mimeType: 'image/jpeg',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Could not read audio recording'));
    reader.readAsDataURL(blob);
  });
}

// 1-sample silent WAV to unlock mobile browser audio autoplay on user tap
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export const AIAssistantModal: React.FC<AIAssistantModalProps> = ({
  open,
  onClose,
  currentScreen,
  user,
  joinsCount,
  onCopy,
}) => {
  const [question, setQuestion] = useState('');
  const [screenshotPreview, setScreenshotPreview] = useState<string>('');
  const [screenshotMime, setScreenshotMime] = useState<string>('image/jpeg');
  const [capturingScreen, setCapturingScreen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [voiceProcessing, setVoiceProcessing] = useState(false);
  const [playingReplyId, setPlayingReplyId] = useState<string | null>(null);
  const [voiceLoadingReplyId, setVoiceLoadingReplyId] = useState<string | null>(null);
  const [autoVoice, setAutoVoice] = useState(true);
  const [voiceName, setVoiceName] = useState<'Puck' | 'Kore' | 'Charon'>('Puck');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [replies, setReplies] = useState<AiReply[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const vadCleanupRef = useRef<(() => void) | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const bottomScrollRef = useRef<HTMLDivElement | null>(null);

  const unlockMobileAudio = useCallback(() => {
    try {
      const unlockEl = new Audio(SILENT_WAV_DATA_URI);
      unlockEl.volume = 0.01;
      void unlockEl.play().catch(() => {
        // Ignore if not needed
      });
    } catch {
      // Ignore
    }
  }, []);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setPlayingReplyId(null);
  }, []);

  const cleanupRecordingHelpers = useCallback(() => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (vadCleanupRef.current) {
      vadCleanupRef.current();
      vadCleanupRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      stopAudio();
      cleanupRecordingHelpers();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
      setRecordSeconds(0);
    }
  }, [cleanupRecordingHelpers, open, stopAudio]);

  useEffect(() => {
    return () => {
      stopAudio();
      cleanupRecordingHelpers();
    };
  }, [cleanupRecordingHelpers, stopAudio]);

  useEffect(() => {
    if (replies.length > 0) {
      bottomScrollRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
    }
  }, [replies.length]);

  const buildHistoryPayload = useCallback(
    () =>
      replies.slice(-3).flatMap((r) => [
        {role: 'user' as const, text: r.userText},
        {role: 'assistant' as const, text: r.answer},
      ]),
    [replies],
  );

  const buildPlayerStatsPayload = useCallback(
    () =>
      user
        ? {
            name: user.name,
            coins: user.coins,
            bonusCoins: user.bonusCoins,
            pkr: user.pkr,
            joinsCount: Math.max(user.joinsCount, joinsCount),
            wins: user.wins,
          }
        : null,
    [joinsCount, user],
  );

  const playBase64Wav = useCallback(
    async (replyId: string, base64Wav: string) => {
      stopAudio();
      if (!base64Wav) return;
      try {
        const binary = atob(base64Wav);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], {type: 'audio/wav'});
        const url = URL.createObjectURL(blob);
        audioUrlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => {
          setPlayingReplyId(null);
        };
        audio.onerror = () => {
          setPlayingReplyId(null);
        };
        setPlayingReplyId(replyId);
        await audio.play();
      } catch {
        setPlayingReplyId(null);
      }
    },
    [stopAudio],
  );

  const speakReply = useCallback(
    async (item: AiReply) => {
      unlockMobileAudio();
      if (playingReplyId === item.id) {
        stopAudio();
        return;
      }
      if (item.audioBase64) {
        await playBase64Wav(item.id, item.audioBase64);
        return;
      }

      const textToSpeak = (item.spokenScript || item.answer).trim();
      if (!textToSpeak) return;
      stopAudio();
      setVoiceLoadingReplyId(item.id);
      try {
        const res = await fetch('/api/ai-voice', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({text: textToSpeak, voiceName}),
        });
        const data = await res.json();
        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || 'Real voice playback unavailable.');
        }
        const wav = String(data.audioBase64);
        setReplies((prev) =>
          prev.map((r) => (r.id === item.id ? {...r, audioBase64: wav} : r)),
        );
        await playBase64Wav(item.id, wav);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Real voice playback failed.',
        );
      } finally {
        setVoiceLoadingReplyId(null);
      }
    },
    [playBase64Wav, playingReplyId, stopAudio, unlockMobileAudio, voiceName],
  );

  const askAi = useCallback(
    async (
      customPrompt?: string,
      overrideScreenshot?: {base64: string; mimeType: string},
    ) => {
      const promptToSend = (customPrompt ?? question).trim();
      const activeShot = overrideScreenshot?.base64 ?? screenshotPreview;
      const activeMime = overrideScreenshot?.mimeType ?? screenshotMime;
      if (!promptToSend && !activeShot) return;
      if (loading || voiceProcessing) return;

      unlockMobileAudio();
      stopAudio();
      setLoading(true);
      setErrorMsg('');

      try {
        const res = await fetch('/api/ai-support', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            question: promptToSend,
            currentScreen,
            screenshotBase64: activeShot || undefined,
            screenshotMimeType: activeMime,
            playerStats: buildPlayerStatsPayload(),
            history: buildHistoryPayload(),
            includeVoice: autoVoice,
            voiceName,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'AI service could not respond right now.');
        }

        const newReply: AiReply = {
          id: `ai_${Date.now()}`,
          userText:
            promptToSend || 'Screenshot dekh kar step-by-step samjhayein.',
          isVoiceInput: false,
          answer: String(data.answer || ''),
          spokenScript: String(data.spokenScript || data.answer || ''),
          audioBase64: String(data.audioBase64 || ''),
          screenshotAnalysis: String(data.screenshotAnalysis || ''),
          targetButton: String(data.targetButton || ''),
          guideMode: String(data.guideMode || 'join_tournament'),
          steps: Array.isArray(data.steps) ? data.steps.map(String) : [],
          showWhatsAppSupport: Boolean(data.showWhatsAppSupport ?? true),
        };
        setReplies((prev) => [...prev, newReply]);
        if (!customPrompt) setQuestion('');

        if (autoVoice && newReply.audioBase64) {
          void playBase64Wav(newReply.id, newReply.audioBase64);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'AI helper temporary unavailable. Please contact Sami Sir on WhatsApp 0316-6866847.',
        );
      } finally {
        setLoading(false);
      }
    },
    [
      autoVoice,
      buildHistoryPayload,
      buildPlayerStatsPayload,
      currentScreen,
      loading,
      playBase64Wav,
      question,
      screenshotMime,
      screenshotPreview,
      stopAudio,
      unlockMobileAudio,
      voiceName,
      voiceProcessing,
    ],
  );

  const handleScreenshotChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const {base64, mimeType} = await compressScreenshotFile(file);
    setScreenshotPreview(base64);
    setScreenshotMime(mimeType);
    if (base64) {
      void askAi(
        question.trim() ||
          'Is screenshot ko dekh kar step by step aur voice mein samjhayein ke ab kya karna hai.',
        {base64, mimeType},
      );
    }
  };

  const handleCaptureAppScreen = async () => {
    if (capturingScreen || loading || voiceProcessing) return;
    unlockMobileAudio();
    const target = document.getElementById('arena-capture-root');
    if (!target) {
      fileInputRef.current?.click();
      return;
    }
    setCapturingScreen(true);
    setErrorMsg('');
    try {
      const dataUrl = await toJpeg(target, {
        quality: 0.78,
        pixelRatio: 1,
        backgroundColor: '#0A0B0F',
        skipFonts: true,
      });
      setScreenshotPreview(dataUrl);
      setScreenshotMime('image/jpeg');
      await askAi(
        question.trim() ||
          'Maine abhi apni app screen ka screenshot liya hai. Is screenshot ko dekh kar batayein main kis screen par hoon aur agla step kya hai.',
        {base64: dataUrl, mimeType: 'image/jpeg'},
      );
    } catch {
      setErrorMsg(
        'Auto screen capture is browser mein blocked hai — neeche "Upload Screenshot" se apna screenshot attach karein.',
      );
    } finally {
      setCapturingScreen(false);
    }
  };

  const stopRecordingAndAsk = useCallback(() => {
    cleanupRecordingHelpers();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    setRecordSeconds(0);
  }, [cleanupRecordingHelpers]);

  const handleToggleVoiceRecord = async () => {
    unlockMobileAudio();
    if (isRecording) {
      stopRecordingAndAsk();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Voice mic is browser mein supported nahi hai — apna sawal type karein.');
      return;
    }

    stopAudio();
    setErrorMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      const preferredMime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(
        (m) => MediaRecorder.isTypeSupported(m),
      );
      const recorder = preferredMime
        ? new MediaRecorder(stream, {mimeType: preferredMime})
        : new MediaRecorder(stream);
      const actualMime = recorder.mimeType || preferredMime || 'audio/webm';
      recordedChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        cleanupRecordingHelpers();
        stream.getTracks().forEach((track) => track.stop());
        const audioBlob = new Blob(recordedChunksRef.current, {type: actualMime});
        if (audioBlob.size < 400) {
          setErrorMsg('Awaaz record nahi hui — mic ke qareeb bol kar dobara koshish karein.');
          return;
        }

        setVoiceProcessing(true);
        try {
          const audioBase64 = await blobToBase64(audioBlob);
          const res = await fetch('/api/ai-voice-ask', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              audioBase64,
              audioMimeType: actualMime,
              currentScreen,
              screenshotBase64: screenshotPreview || undefined,
              screenshotMimeType: screenshotMime,
              playerStats: buildPlayerStatsPayload(),
              history: buildHistoryPayload(),
              includeVoice: autoVoice,
              voiceName,
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'Voice sawal process nahi ho saka.');
          }
          if (data.emptyTranscript) {
            setErrorMsg(
              String(
                data.answer ||
                  'Awaaz saaf sunai nahi di — mic dabakar dobara bolein.',
              ),
            );
            return;
          }

          const newReply: AiReply = {
            id: `ai_voice_${Date.now()}`,
            userText: String(data.transcript || 'Voice Sawal'),
            isVoiceInput: true,
            answer: String(data.answer || ''),
            spokenScript: String(data.spokenScript || data.answer || ''),
            audioBase64: String(data.audioBase64 || ''),
            screenshotAnalysis: String(data.screenshotAnalysis || ''),
            targetButton: String(data.targetButton || ''),
            guideMode: String(data.guideMode || 'join_tournament'),
            steps: Array.isArray(data.steps) ? data.steps.map(String) : [],
            showWhatsAppSupport: Boolean(data.showWhatsAppSupport ?? true),
          };
          setReplies((prev) => [...prev, newReply]);

          if (autoVoice && newReply.audioBase64) {
            void playBase64Wav(newReply.id, newReply.audioBase64);
          }
        } catch (err) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Voice Q&A temporary unavailable. Sami Sir se WhatsApp 0316-6866847 par rabta karein.',
          );
        } finally {
          setVoiceProcessing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      setRecordSeconds(0);

      const startedAt = Date.now();
      recordTimerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAt) / 1000);
        setRecordSeconds(secs);
        if (secs >= 15 && mediaRecorderRef.current?.state === 'recording') {
          stopRecordingAndAsk();
        }
      }, 400);

      // Hands-free silence detection: auto-sends ~1.7s after user finishes speaking
      try {
        const AudioCtx = window.AudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          let heardSpeech = false;
          let lastSpeechAt = Date.now();

          const vadInterval = window.setInterval(() => {
            analyser.getByteTimeDomainData(dataArray);
            let peak = 0;
            for (let i = 0; i < dataArray.length; i += 1) {
              const amp = Math.abs(dataArray[i] - 128);
              if (amp > peak) peak = amp;
            }
            const elapsed = Date.now() - startedAt;
            if (peak > 12) {
              heardSpeech = true;
              lastSpeechAt = Date.now();
            } else if (heardSpeech && elapsed > 1200 && Date.now() - lastSpeechAt > 1700) {
              if (mediaRecorderRef.current?.state === 'recording') {
                stopRecordingAndAsk();
              }
            }
          }, 180);

          vadCleanupRef.current = () => {
            window.clearInterval(vadInterval);
            void ctx.close().catch(() => {
              // Ignore
            });
          };
        }
      } catch {
        // Silence detector optional; manual Stop always works
      }
    } catch {
      setErrorMsg('Mic permission allow karein taake aap bol kar sawal pooch sakein.');
      setIsRecording(false);
    }
  };

  if (!open) return null;

  const isBusy = loading || voiceProcessing || capturingScreen;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-assistant-title"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-white/15 bg-[#12141C] p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-zinc-700 sm:hidden" />

        {/* Header + Real Voice Toggle */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF7A00] to-[#FF3D00] text-white shadow-lg shadow-[#FF6B00]/20">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="ai-assistant-title"
                className="font-display text-2xl font-extrabold text-white"
              >
                AI Voice &amp; Screen Guide
              </h2>
              <p className="text-xs font-semibold text-zinc-400">
                Awaaz mein sawal poochein — AI real voice mein jawab dega
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !autoVoice;
                setAutoVoice(next);
                if (!next) stopAudio();
              }}
              aria-label={autoVoice ? 'Mute auto voice' : 'Enable auto voice'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors ${
                autoVoice
                  ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/10 bg-[#191C26] text-zinc-400'
              }`}
            >
              {autoVoice ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
              {autoVoice ? 'Voice ON' : 'Voice OFF'}
            </button>

            <button
              type="button"
              onClick={() => {
                stopAudio();
                onClose();
              }}
              aria-label="Close AI assistant"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-white/10 bg-[#191C26] text-zinc-300 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Dedicated Hands-Free Voice Talk Banner */}
        <div className="mt-4 rounded-2xl border-2 border-[#FF6B00]/45 bg-gradient-to-r from-[#1E1410] via-[#171923] to-[#131B1A] p-4 shadow-lg">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FF8A3D]">
                Live Voice Assistant · Urdu / English
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-white">
                {isRecording
                  ? `Sun raha hoon (${recordSeconds}s)... Bol kar thora rukein`
                  : voiceProcessing
                    ? 'Aapke sawal ka real voice jawab tayar ho raha hai...'
                    : 'Mic dabayein aur bol kar kuch bhi poochein'}
              </p>
            </div>

            <button
              type="button"
              disabled={loading || voiceProcessing || capturingScreen}
              onClick={() => void handleToggleVoiceRecord()}
              className={`inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-xs font-extrabold text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60 ${
                isRecording
                  ? 'animate-pulse bg-red-600 shadow-red-600/30'
                  : 'bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] shadow-[#FF6B00]/30'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="h-4 w-4 fill-current" />
                  Stop &amp; Jawab Sunein
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  {voiceProcessing ? 'Processing Voice...' : 'Bol Kar Poochein'}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Always Visible Sami Sir Direct WhatsApp Support Card */}
        <div className="mt-3 flex flex-col justify-between gap-3 rounded-xl border border-emerald-500/45 bg-[#111B16] p-3.5 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
              Sami Sir · Direct Owner WhatsApp Support
            </p>
            <p className="font-mono-num text-base font-extrabold text-white">
              {WHATSAPP_SUPPORT_DISPLAY}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={WHATSAPP_SUPPORT_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-emerald-500"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Sami Sir WhatsApp
            </a>
            <button
              type="button"
              onClick={() => void onCopy(WHATSAPP_SUPPORT_NUMBER, 'Sami Sir WhatsApp')}
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-[#191C26] px-3 py-1.5 text-xs font-bold text-white"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy
            </button>
          </div>
        </div>

        {/* Quick Questions + Voice Style */}
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-zinc-400">Quick Help Topics:</p>
            <select
              aria-label="Select AI voice tone"
              value={voiceName}
              onChange={(e) => {
                setVoiceName(e.target.value as 'Puck' | 'Kore' | 'Charon');
              }}
              className="rounded-lg border border-white/10 bg-[#191C26] px-2.5 py-1 text-[11px] font-bold text-zinc-200 focus:border-[#FF6B00] focus:outline-none"
            >
              <option value="Puck">Voice: Puck (Friendly)</option>
              <option value="Kore">Voice: Kore (Clear)</option>
              <option value="Charon">Voice: Charon (Deep)</option>
            </select>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isBusy}
                onClick={() => void askAi(q)}
                className="flex min-h-[40px] items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#191C26] px-3 py-2 text-left text-xs font-bold text-zinc-200 transition-colors hover:border-[#FF6B00] disabled:opacity-50"
              >
                <span>{q}</span>
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#FF7A1A]" />
              </button>
            ))}
          </div>
        </div>

        {/* Screenshot Capture + Upload + Text Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askAi();
          }}
          className="mt-4 space-y-3"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleScreenshotChange(e)}
            className="sr-only"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleCaptureAppScreen()}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#FF6B00]/50 bg-[#FF6B00]/15 px-3.5 py-2 text-xs font-extrabold text-[#FF9B54] hover:bg-[#FF6B00]/25 disabled:opacity-50"
            >
              <MonitorSmartphone className="h-4 w-4" />
              {capturingScreen ? 'Capturing Screen...' : 'Capture Screen & Explain'}
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-extrabold text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
            >
              <Camera className="h-4 w-4" />
              {screenshotPreview ? 'Change Screenshot' : 'Upload Screenshot'}
            </button>

            {screenshotPreview && (
              <button
                type="button"
                onClick={() => setScreenshotPreview('')}
                className="text-xs font-bold text-red-400 hover:underline"
              >
                Remove
              </button>
            )}
          </div>

          {screenshotPreview && (
            <div className="rounded-xl border border-white/15 bg-[#0D0F15] p-2">
              <img
                src={screenshotPreview}
                alt="App screenshot for AI explanation"
                className="max-h-36 w-full rounded-lg object-contain"
              />
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ya yahan likh kar sawal poochein..."
              className="min-h-[46px] min-w-0 flex-1 rounded-xl border border-white/10 bg-[#191C26] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6B00] focus:outline-none"
            />

            <button
              type="submit"
              disabled={isBusy || (!question.trim() && !screenshotPreview)}
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#FF3D00] px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {loading ? 'Thinking...' : 'Ask AI'}
            </button>
          </div>
        </form>

        {/* Error Display */}
        {errorMsg && (
          <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-xs font-semibold text-red-300">
            {errorMsg}
          </div>
        )}

        {/* Multi-Turn Voice & Text Conversation Thread */}
        {replies.length > 0 && (
          <div className="mt-4 space-y-4">
            {replies.map((item) => {
              const isPlayingThis = playingReplyId === item.id;
              const isLoadingVoiceThis = voiceLoadingReplyId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-white/15 bg-[#181B26] p-4"
                >
                  {/* User Prompt Bubble */}
                  <div className="mb-3 rounded-xl border border-white/10 bg-[#12141D] px-3 py-2 text-xs">
                    <span className="font-extrabold text-amber-300">
                      {item.isVoiceInput ? 'Aapne Voice Mein Kaha:' : 'Aapka Sawal:'}
                    </span>{' '}
                    <span className="font-medium text-zinc-200">{item.userText}</span>
                  </div>

                  {/* AI Reply Header + Voice Player */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#FF8A3D]">
                      <Bot className="h-4 w-4" />
                      <span>AI Arena Assistant</span>
                    </div>

                    <button
                      type="button"
                      disabled={isLoadingVoiceThis}
                      onClick={() => void speakReply(item)}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-extrabold transition-colors disabled:opacity-60 ${
                        isPlayingThis
                          ? 'bg-red-600 text-white'
                          : 'bg-emerald-600 text-white hover:bg-emerald-500'
                      }`}
                    >
                      {isPlayingThis ? (
                        <>
                          <Square className="h-3.5 w-3.5 fill-current" />
                          Stop Voice
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" />
                          {isLoadingVoiceThis ? 'Preparing Voice...' : 'Real Voice Sunein'}
                        </>
                      )}
                    </button>
                  </div>

                  {item.screenshotAnalysis && (
                    <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs">
                      <p className="font-extrabold uppercase tracking-wider text-amber-300">
                        Screenshot Inspection
                      </p>
                      <p className="mt-1 font-medium leading-relaxed text-zinc-100">
                        {item.screenshotAnalysis}
                      </p>
                    </div>
                  )}

                  {item.targetButton && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#FF6B00]/45 bg-[#FF6B00]/15 px-3 py-2 text-xs">
                      <span className="font-bold text-zinc-200">Agla Action Tap Karein:</span>
                      <span className="font-extrabold text-[#FF8A3D]">
                        {item.targetButton}
                      </span>
                    </div>
                  )}

                  <p className="mt-3 whitespace-pre-line text-sm font-medium leading-relaxed text-zinc-100">
                    {item.answer}
                  </p>

                  {item.steps.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
                      {item.steps.map((step, i) => (
                        <div
                          key={`${item.id}-step-${i + 1}`}
                          className="flex items-start gap-2 text-xs font-semibold text-zinc-200"
                        >
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{step}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {renderVisualScreenGuide(item.guideMode)}

                  {item.showWhatsAppSupport && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-xs">
                      <span className="font-extrabold text-emerald-300">
                        Sami Sir WhatsApp: {WHATSAPP_SUPPORT_DISPLAY}
                      </span>
                      <a
                        href={WHATSAPP_SUPPORT_LINK}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-extrabold text-white underline"
                      >
                        Sami Sir se Rabta Karein
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={bottomScrollRef} />
          </div>
        )}
      </div>
    </div>
  );
};
