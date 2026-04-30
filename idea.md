# 🎧 Speakmoji / StickerTalk — Project Summary

## 🧠 Core Idea
Create a new type of sticker:
> **Animated stickers with optional voice playback (muted by default).**

Users see a normal animated sticker, but can **tap to hear audio** that matches the animation.

---

## 🎯 Goal
Build a platform that:
1. Takes an existing **GIF / animated sticker**
2. Adds **synchronized audio**
3. Outputs a **WhatsApp-compatible MP4**
4. Behaves like a sticker:
   - Auto-plays
   - Muted by default
   - Tap to unmute

---

## ⚠️ Key Constraint (Important)
WhatsApp does **NOT support audio stickers natively**.

### Workaround
Use **short MP4 videos**:
- WhatsApp already supports:
  - Auto-playing videos
  - Muted by default playback
  - Tap to unmute

👉 So we simulate “audio stickers” using **video stickers**

---

## 🏗️ MVP Scope (Keep It Tight)

### Input
- GIF or WebP sticker
- Audio file (MP3 / WAV)

### Output
- Short MP4 (1–4 seconds)
- Optimized for WhatsApp sharing

### Features
- Upload sticker
- Upload or generate audio
- Merge both
- Preview (muted by default)
- Download/share

---

## ⚙️ Tech Stack

### Backend
- Node.js (Express or Fastify)
- FFmpeg (core processing engine)
- Multer (file uploads)

### Frontend
- React or Next.js
- Simple upload UI
- Video preview (muted autoplay)

### Storage (optional for MVP)
- Local filesystem
- Upgrade later to S3 / Cloud Storage

---

## 🔥 Core Engine: Media Merger

### Responsibilities
- Convert GIF → MP4
- Attach audio
- Match duration
- Optimize for size and playback
- Ensure compatibility with WhatsApp

---

## 🧪 FFmpeg Command (Baseline)

```bash
ffmpeg \
-i sticker.gif \
-i voice.mp3 \
-shortest \
-c:v libx264 \
-profile:v baseline \
-level 3.0 \
-pix_fmt yuv420p \
-movflags +faststart \
-c:a aac \
-b:a 96k \
-r 30 \
-vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2" \
output.mp4