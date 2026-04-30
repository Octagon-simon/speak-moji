import { useState, useRef, useCallback, useEffect, DragEvent, ChangeEvent } from 'react';

type Status = 'idle' | 'processing' | 'done' | 'error';

interface UploadedFile {
  file: File;
  preview?: string;
}

function DropZone({
  label,
  accept,
  icon,
  uploaded,
  accentClass,
  hoverBorderClass,
  onFile,
}: {
  label: string;
  accept: string;
  icon: string;
  uploaded: UploadedFile | null;
  accentClass: string;
  hoverBorderClass: string;
  onFile: (f: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) onFile(file);
    },
    [onFile]
  );

  const isActive = uploaded || dragging;

  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`
        relative flex flex-col items-center justify-center min-h-[190px] rounded-2xl
        border-2 border-dashed cursor-pointer transition-all select-none
        ${isActive ? `${accentClass} border-opacity-80` : `border-[#2e2e2e] bg-[#111] ${hoverBorderClass}`}
      `}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
        }}
      />
      {uploaded ? (
        <div className="flex flex-col items-center gap-2 px-4 w-full">
          {uploaded.preview ? (
            <img src={uploaded.preview} alt="preview" className="max-h-[90px] max-w-full object-contain rounded-lg" />
          ) : (
            <span className="text-4xl">{icon}</span>
          )}
          <p className="text-xs text-gray-300 text-center truncate w-full px-2">{uploaded.file.name}</p>
          <p className="text-[10px] text-gray-500">click to change</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <span className="text-5xl">{icon}</span>
          <p className="text-sm font-medium text-gray-300">{label}</p>
          <p className="text-xs text-gray-600">drop or click to upload</p>
        </div>
      )}
    </div>
  );
}

function AudioInput({
  uploaded,
  onFile,
}: {
  uploaded: UploadedFile | null;
  onFile: (f: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [dragging, setDragging] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSecs, setRecordSecs] = useState(0);
  const [micError, setMicError] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  // Revoke the old preview URL and set a new one, resetting playback state.
  const applyPreview = (url: string) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = url;
    setPreviewUrl(url);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  };

  const handleFileSelected = (file: File) => {
    audioRef.current?.pause();
    applyPreview(URL.createObjectURL(file));
    onFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelected(file);
  };

  const startRecording = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setMicError('');
    audioRef.current?.pause();
    setIsPlaying(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      chunksRef.current = [];

      mr.ondataavailable = (ev) => { if (ev.data.size > 0) chunksRef.current.push(ev.data); };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        applyPreview(URL.createObjectURL(blob));
        onFile(new File([blob], 'recording.webm', { type: 'audio/webm' }));
        stream.getTracks().forEach((t) => t.stop());
      };

      mr.start();
      setIsRecording(true);
      setRecordSecs(0);
      timerRef.current = setInterval(() => setRecordSecs((s) => s + 1), 1000);
    } catch {
      setMicError('Mic access denied.');
    }
  };

  const stopRecording = (e: React.MouseEvent) => {
    e.stopPropagation();
    mediaRecorderRef.current?.stop();
    if (timerRef.current) clearInterval(timerRef.current);
    setIsRecording(false);
  };

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      el.play();
      setIsPlaying(true);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const el = audioRef.current;
    if (!el || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    el.currentTime = ((e.clientX - rect.left) / rect.width) * duration;
  };

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  const isActive = (uploaded || dragging) && !isRecording;

  return (
    <div
      onClick={() => !isRecording && inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`
        relative flex flex-col items-center justify-center min-h-[190px] rounded-2xl
        border-2 border-dashed transition-all select-none
        ${isRecording
          ? 'border-red-500 bg-red-500/10 cursor-default'
          : isActive
          ? 'border-pink-500 bg-pink-500/10 cursor-pointer'
          : 'border-[#2e2e2e] bg-[#111] hover:border-pink-500/40 cursor-pointer'
        }
      `}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".mp3,.wav,.ogg,audio/*"
        className="hidden"
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelected(file);
        }}
      />

      {/* Hidden audio element — always mounted when a preview URL exists */}
      {previewUrl && (
        <audio
          ref={audioRef}
          src={previewUrl}
          onLoadedMetadata={() => setDuration(audioRef.current?.duration ?? 0)}
          onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime ?? 0)}
          onEnded={() => { setIsPlaying(false); setCurrentTime(0); }}
        />
      )}

      {isRecording ? (
        /* ── Recording active ── */
        <div className="flex flex-col items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
          <p className="text-3xl font-mono font-bold text-red-400">{fmt(recordSecs)}</p>
          <p className="text-xs text-gray-500">Recording…</p>
          <button
            onClick={stopRecording}
            className="mt-1 px-5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition-all"
          >
            ■ Stop
          </button>
        </div>
      ) : uploaded ? (
        /* ── File/recording ready ── */
        <div className="flex flex-col items-center gap-2 px-4 w-full">
          <span className="text-3xl">🎵</span>
          <p className="text-xs text-gray-300 text-center truncate w-full px-2">{uploaded.file.name}</p>

          {/* Playback controls */}
          <div className="w-full flex flex-col gap-1.5 mt-0.5" onClick={(e) => e.stopPropagation()}>
            {/* Scrub bar */}
            <div
              className="w-full h-1.5 bg-[#2a2a2a] rounded-full cursor-pointer group"
              onClick={handleSeek}
            >
              <div
                className="h-full bg-pink-500 rounded-full group-hover:bg-pink-400 transition-colors"
                style={{ width: duration ? `${(currentTime / duration) * 100}%` : '0%' }}
              />
            </div>
            {/* Play/pause + time */}
            <div className="flex items-center gap-2">
              <button
                onClick={togglePlay}
                className="w-7 h-7 rounded-full bg-pink-600 hover:bg-pink-500 flex items-center justify-center text-white flex-shrink-0 transition-all"
                style={{ fontSize: '10px' }}
              >
                {isPlaying ? '⏸' : '▶'}
              </button>
              <span className="text-[10px] text-gray-500 font-mono tabular-nums">
                {fmt(currentTime)} / {duration ? fmt(duration) : '--:--'}
              </span>
            </div>
          </div>

          <p className="text-[10px] text-gray-600">click zone to change file</p>
          <Divider />
          <button
            onClick={startRecording}
            className="px-3 py-1 rounded-lg bg-[#1e1e1e] hover:bg-[#252525] border border-[#333] text-xs text-gray-400 flex items-center gap-1.5 transition-all"
          >
            🎙️ Record again
          </button>
          {micError && <p className="text-[10px] text-red-400">{micError}</p>}
        </div>
      ) : (
        /* ── Default empty state ── */
        <div className="flex flex-col items-center gap-2 px-4 w-full">
          <span className="text-5xl">🎵</span>
          <p className="text-sm font-medium text-gray-300">Audio</p>
          <p className="text-xs text-gray-600">drop or click to upload</p>
          <Divider />
          <button
            onClick={startRecording}
            className="px-4 py-1.5 rounded-lg bg-[#1a1a1a] hover:bg-[#222] border border-[#2e2e2e] text-xs text-gray-300 flex items-center gap-1.5 transition-all"
          >
            🎙️ Record live
          </button>
          {micError && <p className="text-[10px] text-red-400">{micError}</p>}
        </div>
      )}
    </div>
  );
}

function Divider() {
  return (
    <div className="flex items-center gap-2 w-full mt-1">
      <div className="h-px bg-[#2a2a2a] flex-1" />
      <span className="text-[10px] text-gray-600">or</span>
      <div className="h-px bg-[#2a2a2a] flex-1" />
    </div>
  );
}

export default function App() {
  const [sticker, setSticker] = useState<UploadedFile | null>(null);
  const [audio, setAudio] = useState<UploadedFile | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleStickerFile = useCallback((file: File) => {
    setSticker({ file, preview: URL.createObjectURL(file) });
  }, []);

  const handleAudioFile = useCallback((file: File) => {
    setAudio({ file });
  }, []);

  const handleMerge = async () => {
    if (!sticker || !audio) return;
    setStatus('processing');
    setErrorMsg('');

    try {
      const fd = new FormData();
      fd.append('sticker', sticker.file);
      fd.append('audio', audio.file);

      const res = await fetch('/api/merge', { method: 'POST', body: fd });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Server error ${res.status}`);
      }

      const blob = await res.blob();
      if (outputUrl) URL.revokeObjectURL(outputUrl);
      setOutputUrl(URL.createObjectURL(blob));
      setStatus('done');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong');
      setStatus('error');
    }
  };

  const handleDownload = () => {
    if (!outputUrl) return;
    const a = document.createElement('a');
    a.href = outputUrl;
    a.download = 'speakmoji.mp4';
    a.click();
  };

  const canMerge = sticker && audio && status !== 'processing';

  return (
    <main className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center px-4 py-14">
      <div className="w-full max-w-lg">

        <div className="text-center mb-10">
          <h1 className="text-5xl font-extrabold tracking-tight bg-gradient-to-r from-violet-400 to-pink-500 bg-clip-text text-transparent">
            SpeakMoji
          </h1>
          <p className="mt-2 text-gray-400">Pair a sticker with a voice. Share on WhatsApp.</p>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-5">
          <DropZone
            label="Sticker"
            accept=".gif,.webp,image/gif,image/webp"
            icon="🖼️"
            uploaded={sticker}
            accentClass="border-violet-500 bg-violet-500/10"
            hoverBorderClass="hover:border-violet-500/40"
            onFile={handleStickerFile}
          />
          <AudioInput uploaded={audio} onFile={handleAudioFile} />
        </div>

        <button
          onClick={handleMerge}
          disabled={!canMerge}
          className={`
            w-full py-4 rounded-2xl font-semibold text-base transition-all
            ${!sticker || !audio
              ? 'bg-[#1c1c1c] text-gray-600 cursor-not-allowed'
              : status === 'processing'
              ? 'bg-gradient-to-r from-violet-700 to-pink-700 animate-pulse cursor-wait'
              : 'bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 shadow-lg shadow-violet-500/20 cursor-pointer'
            }
          `}
        >
          {status === 'processing' ? '⏳  Processing…' : 'Create SpeakMoji'}
        </button>

        {status === 'error' && (
          <div className="mt-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-400 text-sm">
            {errorMsg}
          </div>
        )}

        {status === 'done' && outputUrl && (
          <div className="mt-8 p-6 rounded-2xl bg-[#111] border border-[#222]">
            <p className="text-center text-sm font-medium text-gray-300 mb-4">🎉 Ready to share</p>
            <video
              src={outputUrl}
              className="w-56 mx-auto rounded-xl block"
              autoPlay
              loop
              muted
              playsInline
              controls
            />
            <button
              onClick={handleDownload}
              className="mt-5 w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 font-semibold text-sm transition-all shadow-lg shadow-violet-500/20"
            >
              Download MP4
            </button>
            <p className="mt-3 text-center text-[11px] text-gray-600">
              Send as a video on WhatsApp — it autoplays muted, tap to unmute
            </p>
          </div>
        )}

        <p className="mt-10 text-center text-xs text-gray-700">
          512 × 512 · H.264 baseline · WhatsApp-compatible
        </p>
      </div>
    </main>
  );
}
