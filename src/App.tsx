'use client';

import { useState, useRef, useCallback, DragEvent, ChangeEvent } from 'react';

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

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFile(file);
  };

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
      <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={handleChange} />

      {uploaded ? (
        <div className="flex flex-col items-center gap-2 px-4 w-full">
          {uploaded.preview ? (
            <img
              src={uploaded.preview}
              alt="preview"
              className="max-h-[90px] max-w-full object-contain rounded-lg"
            />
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

        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-5xl font-extrabold tracking-tight bg-gradient-to-r from-violet-400 to-pink-500 bg-clip-text text-transparent">
            SpeakMoji
          </h1>
          <p className="mt-2 text-gray-400">
            Pair a sticker with a voice. Share on WhatsApp.
          </p>
        </div>

        {/* Upload row */}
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
          <DropZone
            label="Audio"
            accept=".mp3,.wav,.ogg,audio/*"
            icon="🎵"
            uploaded={audio}
            accentClass="border-pink-500 bg-pink-500/10"
            hoverBorderClass="hover:border-pink-500/40"
            onFile={handleAudioFile}
          />
        </div>

        {/* Merge button */}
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

        {/* Error */}
        {status === 'error' && (
          <div className="mt-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-400 text-sm">
            {errorMsg}
          </div>
        )}

        {/* Output */}
        {status === 'done' && outputUrl && (
          <div className="mt-8 p-6 rounded-2xl bg-[#111] border border-[#222]">
            <p className="text-center text-sm font-medium text-gray-300 mb-4">
              🎉 Ready to share
            </p>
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
