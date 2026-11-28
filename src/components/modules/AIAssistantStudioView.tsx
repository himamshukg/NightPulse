import React, { useRef, useState } from 'react';
import {
  ExternalLink,
  Film,
  Globe,
  Image as ImageIcon,
  MapPin,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { AssessedRoute, LanguageCode } from '../../types/nightpulse';

interface AIAssistantStudioViewProps {
  activeRoute: AssessedRoute | null;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onNotify: (tone: 'success' | 'warning' | 'info' | 'error', message: string) => void;
}

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
  model?: string;
}

export function AIAssistantStudioView({
  activeRoute,
  language,
  onLanguageChange,
  onNotify,
}: AIAssistantStudioViewProps) {
  const [studioTab, setStudioTab] = useState<'chat' | 'voice' | 'grounding' | 'media'>('chat');

  // Chat state
  const [chatModel, setChatModel] = useState<
    'gemini-4-hydrogen' | 'gemini-3.1-flash-lite' | 'gemini-4-carbon' | 'gemini-4-neon'
  >('gemini-4-hydrogen');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: 'model',
      model: 'gemini-4-hydrogen',
      text: 'Hello — I am NightPulse AI. Ask me to review your selected corridor lighting gaps, suggest safer well-lit transit steps, or explain how check-ins work. I never guarantee safety and always disclose missing data.',
    },
  ]);

  // TTS playback
  const [ttsLoading, setTtsLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  // Search & Maps Grounding
  const [groundQuery, setGroundQuery] = useState('Bengaluru Namma Metro evening last train schedule');
  const [groundType, setGroundType] = useState<'search' | 'maps'>('search');
  const [groundResult, setGroundResult] = useState<{
    text: string;
    links: Array<{ uri: string; title: string }>;
  } | null>(null);
  const [groundLoading, setGroundLoading] = useState(false);

  // Image & Video Generation
  const [imagePrompt, setImagePrompt] = useState(
    'Well-lit modern urban transit promenade at dusk with bright LED streetlamps, wide accessible sidewalk, clear signage, calm editorial architectural illustration'
  );
  const [imageModel, setImageModel] = useState<'gemini-nano-banana-2.1' | 'gemini-3-pro-image-preview'>('gemini-nano-banana-2.1');
  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);

  const [videoPrompt, setVideoPrompt] = useState(
    'Calm evening street safety briefing animation showing pedestrians walking under bright warm LED streetlamps beside a metro station entrance'
  );
  const [videoRatio, setVideoRatio] = useState<'16:9' | '9:16'>('16:9');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [videoLoading, setVideoLoading] = useState(false);

  // Live API WebSocket voice state
  const [liveConnected, setLiveConnected] = useState(false);
  const [liveTranscripts, setLiveTranscripts] = useState<Array<{ who: string; text: string }>>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const nextPlayTimeRef = useRef(0);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const userMsg: ChatTurn = { role: 'user', text: input.trim() };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);
    try {
      const context = activeRoute
        ? `Selected route: ${activeRoute.label}, Score ${activeRoute.intelligenceScore}/100, Lighting ${activeRoute.lightingCoveragePercent}%, Confidence ${activeRoute.confidenceLevel}`
        : 'No route selected yet.';
      const res = await fetch('/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory,
          model: chatModel,
          language,
          context,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(
          'warning',
          data.requiresPaidKey
            ? `${data.error} (Paid key required for this model; try gemini-4-hydrogen.)`
            : data.error || 'Chat request failed.'
        );
        return;
      }
      setMessages((prev) => [...prev, { role: 'model', text: data.text, model: data.model }]);
    } catch {
      onNotify('error', 'Could not reach NightPulse AI service.');
    } finally {
      setSending(false);
    }
  };

  const handleSpeakText = async (text: string) => {
    setTtsLoading(true);
    try {
      const res = await fetch('/api/v1/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify('warning', data.error || 'TTS failed.');
        return;
      }
      setAudioUrl(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
      onNotify('success', 'Generated spoken briefing via gemini-3.8-flash-tts.');
    } catch {
      onNotify('error', 'Failed to generate audio.');
    } finally {
      setTtsLoading(false);
    }
  };

  const handleGrounding = async () => {
    if (!groundQuery.trim()) return;
    setGroundLoading(true);
    try {
      const endpoint = groundType === 'search' ? '/api/v1/ai/ground-search' : '/api/v1/ai/ground-maps';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: groundQuery }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify('warning', data.error || 'Grounding request failed.');
        return;
      }
      setGroundResult({
        text: data.text,
        links: groundType === 'search' ? data.sources || [] : data.places || [],
      });
    } catch {
      onNotify('error', 'Grounding endpoint unreachable.');
    } finally {
      setGroundLoading(false);
    }
  };

  const handleGenerateImage = async () => {
    setImageLoading(true);
    try {
      const res = await fetch('/api/v1/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imagePrompt,
          model: imageModel,
          imageSize,
          aspectRatio: '16:9',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify('warning', data.error || 'Image generation failed.');
        return;
      }
      setGeneratedImageUrl(data.imageDataUrl);
    } catch {
      onNotify('error', 'Image service unreachable.');
    } finally {
      setImageLoading(false);
    }
  };

  const handleGenerateVideo = async () => {
    setVideoLoading(true);
    try {
      const res = await fetch('/api/v1/ai/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: videoPrompt,
          aspectRatio: videoRatio,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify('warning', data.error || 'Video generation failed.');
        return;
      }
      setGeneratedVideoUrl(data.videoDataUrl);
    } catch {
      onNotify('error', 'Video service unreachable.');
    } finally {
      setVideoLoading(false);
    }
  };

  const stopLiveVoice = () => {
    wsRef.current?.close();
    wsRef.current = null;
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setLiveConnected(false);
  };

  const startLiveVoice = async () => {
    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/live`);
      wsRef.current = ws;

      const ctx = new AudioContext({ sampleRate: 16000 });
      audioCtxRef.current = ctx;
      nextPlayTimeRef.current = 0;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);

      processor.onaudioprocess = (ev) => {
        if (ws.readyState !== WebSocket.OPEN) return;
        const floatData = ev.inputBuffer.getChannelData(0);
        const pcm16 = new Int16Array(floatData.length);
        for (let i = 0; i < floatData.length; i++) {
          const s = Math.max(-1, Math.min(1, floatData[i]));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        const bytes = new Uint8Array(pcm16.buffer);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        ws.send(JSON.stringify({ audio: btoa(bin) }));
      };
      source.connect(processor);
      processor.connect(ctx.destination);

      ws.onmessage = async (event) => {
        const msg = JSON.parse(event.data);
        if (msg.ready) {
          setLiveConnected(true);
          onNotify('success', 'Connected to Gemini 3.8 Live Voice Guardian.');
        } else if (msg.inputTranscript) {
          setLiveTranscripts((prev) => [...prev, { who: 'You', text: msg.inputTranscript }]);
        } else if (msg.outputTranscript) {
          setLiveTranscripts((prev) => [...prev, { who: 'NightPulse Voice', text: msg.outputTranscript }]);
        } else if (msg.audio) {
          const bin = atob(msg.audio);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const pcm = new Int16Array(bytes.buffer);
          const audioBuf = ctx.createBuffer(1, pcm.length, 24000);
          const chan = audioBuf.getChannelData(0);
          for (let i = 0; i < pcm.length; i++) chan[i] = pcm[i] / 32768;
          const srcNode = ctx.createBufferSource();
          srcNode.buffer = audioBuf;
          srcNode.connect(ctx.destination);
          const startAt = Math.max(ctx.currentTime, nextPlayTimeRef.current);
          srcNode.start(startAt);
          nextPlayTimeRef.current = startAt + audioBuf.duration;
        } else if (msg.error) {
          onNotify('warning', msg.error);
          stopLiveVoice();
        }
      };

      ws.onclose = () => {
        setLiveConnected(false);
      };
    } catch (err) {
      onNotify('warning', err instanceof Error ? err.message : 'Microphone or WebSocket access denied.');
      stopLiveVoice();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            NightPulse AI & Multimodal Companion Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Multilingual safety chat, real-time Gemini Live voice companion, Search/Maps grounding, TTS, and civic visual tools.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          {(
            [
              ['chat', 'Safety Chat & TTS'],
              ['voice', 'Live Voice Companion'],
              ['grounding', 'Search & Maps Grounding'],
              ['media', 'Civic Image & Video'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStudioTab(id)}
              className={`rounded-xl px-3.5 py-2 transition ${
                studioTab === id
                  ? 'bg-teal-500 text-slate-950'
                  : 'bg-white dark:bg-[#17152F] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {studioTab === 'chat' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-500 dark:text-slate-400">Model:</span>
              <select
                value={chatModel}
                onChange={(e) => setChatModel(e.target.value as any)}
                className="rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"
              >
                <option value="gemini-4-hydrogen">gemini-4-hydrogen (Standard)</option>
                <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Fast)</option>
                <option value="gemini-4-carbon">gemini-4-carbon (ThinkingLevel.HIGH)</option>
                <option value="gemini-4-neon">gemini-4-neon (Complex)</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-500 dark:text-slate-400">Language:</span>
              <select
                value={language}
                onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
                className="rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-2.5 py-1.5 text-slate-900 dark:text-white"
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="kn">Kannada</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-2xl p-3.5 text-xs sm:text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'ml-auto max-w-xl bg-teal-500/15 text-slate-900 dark:text-white border border-teal-500/30'
                    : 'mr-auto max-w-2xl bg-slate-50 dark:bg-[#0D0B1A] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  <span>{m.role === 'user' ? 'You' : `NightPulse AI (${m.model || chatModel})`}</span>
                  {m.role === 'model' && (
                    <button
                      type="button"
                      disabled={ttsLoading}
                      onClick={() => handleSpeakText(m.text)}
                      className="inline-flex items-center gap-1 text-teal-600 dark:text-teal-400 hover:underline"
                    >
                      <Volume2 className="h-3.5 w-3.5" /> Read Aloud (TTS)
                    </button>
                  )}
                </div>
                <p className="whitespace-pre-line">{m.text}</p>
              </div>
            ))}
          </div>

          {audioUrl && (
            <div className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-3 border border-teal-500/30 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-teal-500">TTS Briefing Ready (gemini-3.8-flash-tts)</span>
              <audio controls src={audioUrl} className="h-8" />
            </div>
          )}

          <form onSubmit={handleSendChat} className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about route lighting, check-in steps, or safety choices..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {sending ? '...' : 'Send'}
            </button>
          </form>
        </div>
      )}

      {studioTab === 'voice' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Real-Time Voice Guardian (gemini-3.8-live)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hands-free 16kHz PCM microphone stream & live 24kHz audio responses over WebSocket.
              </p>
            </div>
            {liveConnected ? (
              <button
                type="button"
                onClick={stopLiveVoice}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white"
              >
                <MicOff className="h-4 w-4" /> End Voice Session
              </button>
            ) : (
              <button
                type="button"
                onClick={startLiveVoice}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-4 py-2.5 text-xs font-bold text-slate-950"
              >
                <Mic className="h-4 w-4" /> Start Live Voice Session
              </button>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] border border-slate-200 dark:border-white/10 p-4 min-h-40 space-y-2 text-xs">
            {liveTranscripts.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">
                Start a live voice session and allow microphone permission to speak directly with NightPulse Voice Guardian.
              </p>
            ) : (
              liveTranscripts.map((t, i) => (
                <div key={i}>
                  <strong className="text-teal-500">{t.who}:</strong>{' '}
                  <span className="text-slate-800 dark:text-slate-200">{t.text}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {studioTab === 'grounding' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-4">
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setGroundType('search')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 ${
                groundType === 'search' ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#0D0B1A] text-slate-700 dark:text-slate-300'
              }`}
            >
              <Globe className="h-3.5 w-3.5" /> Google Search Grounding
            </button>
            <button
              type="button"
              onClick={() => setGroundType('maps')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 ${
                groundType === 'maps' ? 'bg-violet-600 text-white' : 'bg-slate-100 dark:bg-[#0D0B1A] text-slate-700 dark:text-slate-300'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" /> Google Maps Grounding
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={groundQuery}
              onChange={(e) => setGroundQuery(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={handleGrounding}
              disabled={groundLoading}
              className="rounded-xl bg-teal-500 px-4 py-2 text-xs font-bold text-slate-950"
            >
              {groundLoading ? 'Querying...' : 'Verify Live Info'}
            </button>
          </div>

          {groundResult && (
            <div className="rounded-xl bg-slate-50 dark:bg-[#0D0B1A] p-4 border border-slate-200 dark:border-white/10 text-xs space-y-3">
              <p className="text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                {groundResult.text}
              </p>
              {groundResult.links.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-white/10">
                  {groundResult.links.map((l, idx) => (
                    <a
                      key={idx}
                      href={l.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-500/15 px-2.5 py-1 text-teal-600 dark:text-teal-300 hover:underline"
                    >
                      {l.title} <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {studioTab === 'media' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-teal-400" />
              Urban Corridor Concept Image Generator
            </h2>
            <textarea
              rows={3}
              value={imagePrompt}
              onChange={(e) => setImagePrompt(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] p-3 text-xs text-slate-900 dark:text-white"
            />
            <div className="flex flex-wrap gap-2 text-xs">
              <select
                value={imageModel}
                onChange={(e) => setImageModel(e.target.value as any)}
                className="rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"
              >
                <option value="gemini-nano-banana-2.1">gemini-nano-banana-2.1</option>
                <option value="gemini-3-pro-image-preview">gemini-3-pro-image-preview</option>
              </select>
              <select
                value={imageSize}
                onChange={(e) => setImageSize(e.target.value as any)}
                className="rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"
              >
                <option value="1K">1K</option>
                <option value="2K">2K</option>
                <option value="4K">4K</option>
              </select>
              <button
                type="button"
                onClick={handleGenerateImage}
                disabled={imageLoading}
                className="ml-auto rounded-xl bg-teal-500 px-3.5 py-1.5 font-bold text-slate-950"
              >
                {imageLoading ? 'Rendering...' : 'Generate Image'}
              </button>
            </div>
            {generatedImageUrl && (
              <img src={generatedImageUrl} alt="Generated urban corridor" className="w-full rounded-xl border border-white/10" />
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#17152F] p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Film className="h-4 w-4 text-violet-400" />
              Safety Education Video Generator (gemini-omni-1.2-flash)
            </h2>
            <textarea
              rows={3}
              value={videoPrompt}
              onChange={(e) => setVideoPrompt(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] p-3 text-xs text-slate-900 dark:text-white"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={videoRatio}
                onChange={(e) => setVideoRatio(e.target.value as any)}
                className="rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#0D0B1A] px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"
              >
                <option value="16:9">16:9 Landscape</option>
                <option value="9:16">9:16 Portrait</option>
              </select>
              <button
                type="button"
                onClick={handleGenerateVideo}
                disabled={videoLoading}
                className="ml-auto rounded-xl bg-violet-600 px-3.5 py-1.5 font-bold text-white"
              >
                {videoLoading ? 'Generating Video...' : 'Generate Briefing Video'}
              </button>
            </div>
            {generatedVideoUrl && (
              <video controls src={generatedVideoUrl} className="w-full rounded-xl border border-white/10" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
