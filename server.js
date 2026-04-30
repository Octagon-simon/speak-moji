const express = require('express');
const multer = require('multer');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const { randomUUID } = require('crypto');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3001;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

// Serve built frontend in production
app.use(express.static(path.join(__dirname, 'dist')));

app.post(
  '/api/merge',
  upload.fields([
    { name: 'sticker', maxCount: 1 },
    { name: 'audio', maxCount: 1 },
  ]),
  async (req, res) => {
    const files = req.files;

    if (!files?.sticker?.[0] || !files?.audio?.[0]) {
      return res.status(400).json({ error: 'Missing sticker or audio file' });
    }

    const sessionId = randomUUID();
    const tmpDir = path.join(os.tmpdir(), `speakmoji-${sessionId}`);

    try {
      fs.mkdirSync(tmpDir, { recursive: true });

      const stickerFile = files.sticker[0];
      const audioFile = files.audio[0];

      const stickerExt = path.extname(stickerFile.originalname) || '.gif';
      const audioExt = path.extname(audioFile.originalname) || '.mp3';

      const stickerPath = path.join(tmpDir, `sticker${stickerExt}`);
      const audioPath = path.join(tmpDir, `audio${audioExt}`);
      const outputPath = path.join(tmpDir, 'output.mp4');

      fs.writeFileSync(stickerPath, stickerFile.buffer);
      fs.writeFileSync(audioPath, audioFile.buffer);

      const args = [
        '-stream_loop', '-1',
        '-i', stickerPath,
        '-i', audioPath,
        '-shortest',
        '-t', '30',
        '-c:v', 'libx264',
        '-profile:v', 'baseline',
        '-level', '3.0',
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        '-c:a', 'aac',
        '-b:a', '96k',
        '-r', '30',
        '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2',
        outputPath,
      ];

      await new Promise((resolve, reject) => {
        execFile('ffmpeg', args, { timeout: 60_000 }, (err, _stdout, stderr) => {
          if (err) reject(new Error(stderr || err.message));
          else resolve(undefined);
        });
      });

      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Disposition', 'attachment; filename="speakmoji.mp4"');

      const stream = fs.createReadStream(outputPath);
      stream.pipe(res);
      stream.on('end', () => {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      });
    } catch (err) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      console.error('FFmpeg error:', err.message);
      res.status(500).json({ error: err.message || 'Processing failed' });
    }
  }
);

// SPA fallback
app.get('*', (_req, res) => {
  const indexPath = path.join(__dirname, 'dist', 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.send('Run `pnpm build` first, or use `pnpm dev` for development.');
  }
});

app.listen(PORT, () => {
  console.log(`SpeakMoji server → http://localhost:${PORT}`);
});
