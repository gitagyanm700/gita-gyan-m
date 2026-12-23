/**
 * Story Video Studio - Custom Multi-Scene Video & Audio Generator
 * Bhagavad Gita - Gita Gyan M
 *
 * Updates:
 * 1. High-reliability dual-backend TTS fetch (Render Cloud + Localhost fallback)
 * 2. True Male & Female voice support
 * 3. Noticeable cinematic Ken Burns camera drift & zoom ("hale chale tevi motion")
 * 4. Header displays Story Name ONLY (no "Scene 1/2/3")
 * 5. Compact spacing: Subtitle box moved right beneath header pill (cardY = 96) so deities are completely visible
 * 6. Outro screen includes glowing logo from /icons/logo-circle.png
 */

import { fixVideoDuration } from "./videoDurationFixer.js";

// Format / Aspect Ratio Dimensions
export const ASPECT_RATIOS = {
  "9:16": { width: 720, height: 1280, label: "9:16 રીલ્સ / શોર્ટ્સ (Vertical)", isPortrait: true },
  "16:9": { width: 1280, height: 720, label: "16:9 યુટ્યુબ / લેન્ડસ્કેપ (Horizontal)", isPortrait: false },
};

export const SUPPORTED_LANGUAGES = [
  { code: "gu", name: "ગુજરાતી (Gujarati)" },
  { code: "hi", name: "हिन्दी (Hindi)" },
  { code: "en", name: "English" },
  { code: "sa", name: "संस्कृतम् (Sanskrit)" },
];

/**
 * Convert AudioBuffer to standard 16-bit PCM WAV Blob
 */
export function audioBufferToWav(buffer) {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;

  let interleaved;
  if (numChannels === 2) {
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    interleaved = new Float32Array(left.length + right.length);
    let inIdx = 0;
    let outIdx = 0;
    while (inIdx < left.length) {
      interleaved[outIdx++] = left[inIdx];
      interleaved[outIdx++] = right[inIdx];
      inIdx++;
    }
  } else {
    interleaved = buffer.getChannelData(0);
  }

  const dataSize = interleaved.length * (bitDepth / 8);
  const headerSize = 44;
  const totalSize = headerSize + dataSize;
  const arrayBuffer = new ArrayBuffer(totalSize);
  const view = new DataView(arrayBuffer);

  function writeString(v, offset, str) {
    for (let i = 0; i < str.length; i++) {
      v.setUint8(offset + i, str.charCodeAt(i));
    }
  }

  const byteRate = (sampleRate * numChannels * bitDepth) / 8;
  const blockAlign = (numChannels * bitDepth) / 8;

  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(view, 36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < interleaved.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, interleaved[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  return new Blob([view], { type: "audio/wav" });
}

/**
 * Merge multiple AudioBuffers into one continuous AudioBuffer with pause in between
 */
export function concatenateAudioBuffers(audioCtx, buffers, pauseDuration = 0.2) {
  if (!buffers || buffers.length === 0) return null;
  const validBuffers = buffers.filter(Boolean);
  if (validBuffers.length === 0) return null;

  const sampleRate = audioCtx.sampleRate || 44100;
  const pauseSamples = Math.floor(sampleRate * pauseDuration);

  let totalSamples = 0;
  validBuffers.forEach((b, idx) => {
    totalSamples += b.length;
    if (idx < validBuffers.length - 1) {
      totalSamples += pauseSamples;
    }
  });

  const mergedBuffer = audioCtx.createBuffer(1, totalSamples, sampleRate);
  const outputData = mergedBuffer.getChannelData(0);

  let offset = 0;
  validBuffers.forEach((b, idx) => {
    const inputData = b.getChannelData(0);
    outputData.set(inputData, offset);
    offset += b.length;
    if (idx < validBuffers.length - 1) {
      offset += pauseSamples;
    }
  });

  return mergedBuffer;
}

// Memory cache for decoded scene audio buffers so repeated preview/export is instantaneous (0ms)
const ttsAudioMemoryCache = new Map();
let isTtsLocalDead = false;

/**
 * Fetch Audio from Backend TTS API (/api/tts/speak)
 * Uses high-speed memory cache + Dual backend fallback (Render Cloud & Localhost)
 */
function normalizeVoiceGender(voice) {
  const v = String(voice || "").toLowerCase();
  if (v === "baby_girl" || v === "babygirl") return "baby_girl";
  if (v === "baby_boy" || v === "babyboy") return "baby_boy";
  if (v === "cartoon_chipmunk") return "cartoon_chipmunk";
  if (v === "cartoon_dadi") return "cartoon_dadi";
  if (v === "cartoon_dada") return "cartoon_dada";
  if (v === "cartoon_hero") return "cartoon_hero";
  if (v === "female" || v.includes("dhwani") || v.includes("swara") || v.includes("neerja")) {
    return "female";
  }
  return "male";
}

/**
 * Studio-clean natural vocal pitch/timbre resampling using native OfflineAudioContext.
 * Zero metallic/robotic phase artifacts; paired with compensating TTS rate so speaking speed stays natural.
 */
async function resampleAudioBufferNatural(audioCtx, buffer, playbackRate = 1.0) {
  if (!buffer || !playbackRate || Math.abs(playbackRate - 1.0) < 0.02) return buffer;
  try {
    const sampleRate = buffer.sampleRate || 44100;
    const numChannels = buffer.numberOfChannels || 1;
    const newLength = Math.max(1, Math.round(buffer.length / playbackRate));

    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OfflineCtx) return buffer;

    const offlineCtx = new OfflineCtx(numChannels, newLength, sampleRate);
    const source = offlineCtx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = playbackRate;
    source.connect(offlineCtx.destination);
    source.start(0);

    return await offlineCtx.startRendering();
  } catch (e) {
    return buffer;
  }
}

/**
 * Strip inline [expression prompt] tags from dialogue so subtitles show only clean spoken text
 */
export function stripExpressionTags(rawText) {
  if (!rawText || typeof rawText !== "string") return "";
  return rawText
    .replace(/\[[^\[\]\n]{1,120}\]\s*/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/**
 * Parse a user-provided expression / delivery prompt (English, Gujarati, or Hindi)
 * into concrete prosody controls (rateDelta, pitchMul, gainMul, pauseSec).
 */
function parseExpressionPrompt(promptStr) {
  const raw = String(promptStr || "").trim().toLowerCase();
  if (!raw) {
    return { rateDelta: 0, pitchMul: 1.0, gainMul: 1.0, pauseSec: 0.20 };
  }

  let rateDelta = 0;
  let pitchMul = 1.0;
  let gainMul = 1.0;
  let pauseSec = 0.20;

  // Emotion / Acting style
  if (/(angry|furious|shout|yell|rage|strict|scold|stern|fierce|aggressive|commanding|ગુસ્સ|ક્રોધ|ચીસ|ધમકી|કડક)/.test(raw)) {
    rateDelta += 10;
    pitchMul *= 0.94;
    gainMul *= 1.16;
    pauseSec = 0.16;
  } else if (/(sad|cry|crying|tears|emotional|sorrow|hurt|sorry|grief|melancholy|broken|begging|pleading|દુઃખ|દુખ|રડ|આંસુ|ઉદાસ|માફ)/.test(raw)) {
    rateDelta -= 18;
    pitchMul *= 0.92;
    gainMul *= 0.90;
    pauseSec = 0.34;
  } else if (/(whisper|mystery|mysterious|scary|fear|afraid|suspense|dark|spooky|tense|secret|creepy|eerie|રહસ્ય|ફૂસફૂસ|ચુપચાપ|ડર)/.test(raw)) {
    rateDelta -= 16;
    pitchMul *= 0.90;
    gainMul *= 0.84;
    pauseSec = 0.32;
  } else if (/(happy|excited|laugh|joy|joyful|energetic|cheerful|fun|enthusiastic|thrilled|delighted|ખુશ|હસ|આનંદ|ઉત્સાહ|મજા|જોશ)/.test(raw)) {
    rateDelta += 10;
    pitchMul *= 1.07;
    gainMul *= 1.08;
    pauseSec = 0.16;
  } else if (/(question|curious|surprised|shocked|confused|wonder|amazed|astonished|પ્રશ્ન|સવાલ|આશ્ચર્ય|ચોંકી)/.test(raw)) {
    rateDelta += 4;
    pitchMul *= 1.06;
    pauseSec = 0.24;
  } else if (/(serious|deep|heavy|royal|king|authoritative|wise|dramatic|epic|solemn|grand|ગંભીર|ભારે|રાજા|ગૌરવ)/.test(raw)) {
    rateDelta -= 10;
    pitchMul *= 0.87;
    gainMul *= 1.08;
    pauseSec = 0.26;
  } else if (/(calm|peaceful|gentle|loving|sweet|warm|soothing|kind|tender|softhearted|શાંત|પ્રેમ|મીઠા|હળવે)/.test(raw)) {
    rateDelta -= 8;
    pitchMul *= 1.02;
    pauseSec = 0.26;
  } else if (/(cute|child|childish|baby|kid|playful|cartoon|innocent|naughty|બાળક|નાના|ક્યૂટ|મસ્તી)/.test(raw)) {
    rateDelta += 4;
    pitchMul *= 1.12;
    pauseSec = 0.16;
  }

  // Explicit speed modifiers (can combine with any emotion)
  if (/(very fast|super fast|extremely fast|rapidly|quickly|hurried|ઝડપ|ફટાફટ|તેજ)/.test(raw)) {
    rateDelta += 22;
  } else if (/(fast|quick|brisk|energetic pace|upbeat)/.test(raw)) {
    rateDelta += 14;
  } else if (/(very slow|extremely slow|super slow|drag|બહુ ધીમ|એકદમ ધીમ)/.test(raw)) {
    rateDelta -= 22;
  } else if (/(slow|slowly|relaxed|steady|measured|ધીમ|આરામ)/.test(raw)) {
    rateDelta -= 12;
  }

  // Explicit volume / emphasis modifiers
  if (/(very loud|scream|roar|emphasize|emphasis|stress|punch|bold|જોરથી|મોટા અવાજ)/.test(raw)) {
    gainMul *= 1.18;
  } else if (/(loud|loudly|strong|firm)/.test(raw)) {
    gainMul *= 1.12;
  } else if (/(soft|softly|quiet|quietly|low voice|gentle voice|હળવેથી|ધીમા અવાજ)/.test(raw)) {
    gainMul *= 0.84;
  }

  // Explicit pitch modifiers
  if (/(high pitch|high voice|thin|squeaky|sharp|ઊંચા અવાજ)/.test(raw)) {
    pitchMul *= 1.09;
  } else if (/(low pitch|bass|deep voice|gruff|નીચા અવાજ|ઘેરા)/.test(raw)) {
    pitchMul *= 0.89;
  }

  // Pause modifiers
  if (/(long pause|big pause|dramatic pause|pause)/.test(raw)) {
    pauseSec = Math.max(pauseSec, 0.36);
  }

  return {
    rateDelta: Math.max(-32, Math.min(35, rateDelta)),
    pitchMul: Math.max(0.78, Math.min(1.26, pitchMul)),
    gainMul: Math.max(0.65, Math.min(1.3, gainMul)),
    pauseSec,
  };
}

/**
 * Parse a detailed English scene prompt that may contain:
 * 1) Overall scene direction (e.g. "Speak calmly and deeply like a wise narrator.")
 * 2) Word/phrase-specific cues in quotes (e.g. `Say "તમે કોણ છો?" angrily and loudly. Speak "માફ કરો" softly and slowly.`)
 * 3) Optional inline [prompt] tags inside the dialogue itself.
 * Splits the dialogue text into ordered segments with their exact prompt!
 */
function buildPromptSegments(rawText, scenePrompt = "") {
  const cleanDialogue = stripExpressionTags(rawText);
  const fullPrompt = String(scenePrompt || "").trim();
  if (!cleanDialogue) return [];

  // If user also used inline [prompt] tags in dialogue, respect those first
  const inlineTagRegex = /\[([^\[\]\n]{1,120})\]/g;
  if (inlineTagRegex.test(String(rawText || ""))) {
    const normalized = String(rawText || "").replace(/\r\n/g, "\n").trim();
    inlineTagRegex.lastIndex = 0;
    const segments = [];
    let lastIndex = 0;
    let currentPrompt = fullPrompt;
    let match;
    while ((match = inlineTagRegex.exec(normalized)) !== null) {
      const chunk = normalized.slice(lastIndex, match.index).trim();
      if (chunk) segments.push({ prompt: currentPrompt, text: chunk });
      currentPrompt = match[1].trim() || fullPrompt;
      lastIndex = match.index + match[0].length;
    }
    const tail = normalized.slice(lastIndex).trim();
    if (tail) segments.push({ prompt: currentPrompt, text: tail });
    if (segments.length > 0) return segments;
  }

  if (!fullPrompt) {
    return [{ prompt: "", text: cleanDialogue }];
  }

  // Split detailed English prompt into clauses/sentences to separate overall style vs quoted phrase rules
  const promptClauses = fullPrompt
    .split(/(?<=[.!?\n;])\s+|\n+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const phraseRules = [];
  const generalClauses = [];

  for (const clause of promptClauses) {
    const quotedMatch = clause.match(/["“”'‘’]([^"“”'‘’]{1,120})["“”'‘’]/);
    if (quotedMatch && quotedMatch[1].trim()) {
      phraseRules.push({
        phrase: quotedMatch[1].trim(),
        prompt: clause,
      });
    } else {
      generalClauses.push(clause);
    }
  }

  const basePrompt = generalClauses.join(" ").trim() || fullPrompt;

  if (phraseRules.length === 0) {
    return [{ prompt: basePrompt, text: cleanDialogue }];
  }

  // Find every targeted phrase occurrence inside cleanDialogue and split cleanly around them
  const matches = [];
  const lowerDialogue = cleanDialogue.toLowerCase();

  for (const rule of phraseRules) {
    const needle = rule.phrase.toLowerCase();
    let searchFrom = 0;
    while (searchFrom < lowerDialogue.length) {
      const idx = lowerDialogue.indexOf(needle, searchFrom);
      if (idx === -1) break;
      const end = idx + rule.phrase.length;
      const overlaps = matches.some((m) => !(end <= m.start || idx >= m.end));
      if (!overlaps) {
        matches.push({ start: idx, end, prompt: rule.prompt });
      }
      searchFrom = end;
    }
  }

  if (matches.length === 0) {
    return [{ prompt: basePrompt, text: cleanDialogue }];
  }

  matches.sort((a, b) => a.start - b.start);

  const segments = [];
  let cursor = 0;
  for (const m of matches) {
    if (m.start > cursor) {
      const before = cleanDialogue.slice(cursor, m.start).trim();
      if (before) segments.push({ prompt: basePrompt, text: before });
    }
    const target = cleanDialogue.slice(m.start, m.end).trim();
    if (target) segments.push({ prompt: `${basePrompt}. ${m.prompt}`, text: target });
    cursor = m.end;
  }

  if (cursor < cleanDialogue.length) {
    const after = cleanDialogue.slice(cursor).trim();
    if (after) segments.push({ prompt: basePrompt, text: after });
  }

  return segments.length > 0 ? segments : [{ prompt: basePrompt, text: cleanDialogue }];
}

function adjustRatePercent(baseRateStr, deltaPct) {
  const m = String(baseRateStr || "+0%").match(/^([+-]?\d+)%$/);
  const baseVal = m ? parseInt(m[1], 10) : 0;
  const clamped = Math.max(-35, Math.min(40, baseVal + deltaPct));
  return clamped >= 0 ? `+${clamped}%` : `${clamped}%`;
}

function applyGainToAudioBuffer(audioCtx, buffer, gainMul = 1.0) {
  if (!buffer || Math.abs(gainMul - 1.0) < 0.03) return buffer;
  try {
    const out = audioCtx.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const src = buffer.getChannelData(ch);
      const dst = out.getChannelData(ch);
      for (let i = 0; i < src.length; i++) {
        const v = src[i] * gainMul;
        dst[i] = v > 0.98 ? 0.98 : v < -0.98 ? -0.98 : v;
      }
    }
    return out;
  } catch (e) {
    return buffer;
  }
}

async function fetchSingleUtteranceBuffer(audioCtx, cleanSpeechText, lang, apiVoice, effectiveRate, playbackRate) {
  const isLocalHost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1");

  const allEndpoints = isLocalHost
    ? [
        "http://localhost:5000",
        "https://bhagavad-gita-backend-jy1a.onrender.com",
      ]
    : [
        "https://bhagavad-gita-backend-jy1a.onrender.com",
        "http://localhost:5000",
      ];

  const endpoints = allEndpoints.filter(
    (base) => !(isTtsLocalDead && base.includes("localhost:5000"))
  );

  for (const base of endpoints) {
    const isLocal = base.includes("localhost:5000");
    const maxAttempts = isLocal ? 1 : 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const effectiveTimeout = isLocal ? 1500 : 30000;
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), effectiveTimeout);

        const res = await fetch(`${base}/api/tts/speak`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: cleanSpeechText,
            lang: lang || "gu",
            voice: apiVoice,
            rate: effectiveRate,
          }),
          signal: ctrl.signal,
        });

        clearTimeout(tid);

        if (res.ok) {
          const arrayBuffer = await res.arrayBuffer();
          if (arrayBuffer && arrayBuffer.byteLength > 200) {
            const rawBuffer = await audioCtx.decodeAudioData(arrayBuffer);
            const finalBuffer =
              Math.abs(playbackRate - 1.0) >= 0.02
                ? await resampleAudioBufferNatural(audioCtx, rawBuffer, playbackRate)
                : rawBuffer;
            return finalBuffer;
          }
        }
      } catch (err) {
        if (isLocal) {
          isTtsLocalDead = true;
          break;
        }
        console.warn(`TTS fetch attempt ${attempt} failed on ${base}:`, err.message);
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 800));
        }
      }
    }
  }
  return null;
}

function cleanTextForSpeechEngine(rawStr) {
  return String(rawStr || "")
    .replace(/\r?\n+/g, " ")
    .replace(/["'“”‘’«»`]/g, "")
    .replace(/[\(\)\[\]\{\}]/g, " ")
    .replace(/[\u2014\u2013\-_—–]+/g, " ")
    .replace(/\s*[:;：；]\s*/g, ", ")
    .replace(/\.{2,}/g, ".")
    .replace(/\s*([,।\.!?])\s*([,।\.!?])+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchSceneAudio(audioCtx, text, lang = "gu", voice = "male", customRate = null, expressionPrompt = "") {
  if (!text || !text.trim()) {
    return createSilentBuffer(audioCtx, 3);
  }

  const normalizedVoice = normalizeVoiceGender(voice);
  // Compensate TTS speaking rate for natural playbackRate shift (zero robotic artifacts!)
  const voiceProfileMap = {
    male: { apiVoice: "male", playbackRate: 1.0, rate: "+14%" },
    female: { apiVoice: "female", playbackRate: 1.0, rate: "+14%" },
    baby_girl: { apiVoice: "female", playbackRate: 1.24, rate: "-10%" },
    baby_boy: { apiVoice: "male", playbackRate: 1.26, rate: "-12%" },
    cartoon_chipmunk: { apiVoice: "female", playbackRate: 1.38, rate: "-12%" },
    cartoon_hero: { apiVoice: "male", playbackRate: 1.16, rate: "-4%" },
    cartoon_dadi: { apiVoice: "female", playbackRate: 0.88, rate: "+16%" },
    cartoon_dada: { apiVoice: "male", playbackRate: 0.86, rate: "+18%" },
  };
  const profile = voiceProfileMap[normalizedVoice] || voiceProfileMap.male;
  const baseRate = customRate || (lang === "sa" ? "+0%" : profile.rate);
  const promptKey = String(expressionPrompt || "").trim();

  const cacheKey = `${lang}_${normalizedVoice}_${baseRate}_p_${promptKey}_${text.trim()}`;
  if (ttsAudioMemoryCache.has(cacheKey)) {
    return ttsAudioMemoryCache.get(cacheKey);
  }

  // Split by detailed English prompt (word/phrase rules) or inline [prompt] tags
  const segments = customRate
    ? [{ prompt: "", text: stripExpressionTags(text) }]
    : buildPromptSegments(text, promptKey);
  const validSegments = segments.filter((seg) => cleanTextForSpeechEngine(seg.text).length > 0);

  const segBuffers = await Promise.all(
    validSegments.map(async (seg) => {
      const cleanSeg = cleanTextForSpeechEngine(seg.text);
      if (!cleanSeg) return null;

      const expr = customRate
        ? { rateDelta: 0, pitchMul: 1.0, gainMul: 1.0, pauseSec: 0.20 }
        : parseExpressionPrompt(seg.prompt);

      const segRate = customRate
        ? baseRate
        : adjustRatePercent(baseRate, expr.rateDelta);
      const segPlaybackRate = profile.playbackRate * expr.pitchMul;

      const buf = await fetchSingleUtteranceBuffer(
        audioCtx,
        cleanSeg,
        lang,
        profile.apiVoice,
        segRate,
        segPlaybackRate
      );
      if (!buf) return null;
      const gained = applyGainToAudioBuffer(audioCtx, buf, expr.gainMul);
      return { buf: trimAudioSilence(audioCtx, gained), pauseSec: expr.pauseSec };
    })
  );

  const readyParts = segBuffers.filter(Boolean);
  if (readyParts.length === 1) {
    ttsAudioMemoryCache.set(cacheKey, readyParts[0].buf);
    return readyParts[0].buf;
  }
  if (readyParts.length > 1) {
    const avgPause =
      readyParts.slice(0, -1).reduce((sum, p) => sum + p.pauseSec, 0) /
      Math.max(1, readyParts.length - 1);
    const merged = concatenateAudioBuffers(
      audioCtx,
      readyParts.map((p) => p.buf),
      avgPause
    );
    if (merged) {
      ttsAudioMemoryCache.set(cacheKey, merged);
      return merged;
    }
  }

  console.warn("Could not fetch TTS audio from any backend, using silent fallback (not cached)");
  const wordCount = text.trim().split(/\s+/).length;
  const estDuration = Math.max(3, Math.round(wordCount / 2.5));
  const silent = createSilentBuffer(audioCtx, estDuration);
  try {
    silent._isSilentFallback = true;
  } catch (e) {}
  return silent;
}

/**
 * Trim dead leading/trailing silence AND tighten long internal pauses (>0.26s) between two sentences
 * Applies identically to both Male and Female voices.
 */
function trimAudioSilence(audioCtx, buffer) {
  if (!buffer || buffer.duration <= 0.5) return buffer;
  try {
    const sampleRate = buffer.sampleRate;
    const data = buffer.getChannelData(0);
    const len = data.length;
    const threshold = 0.008;

    let startSample = 0;
    while (startSample < len && Math.abs(data[startSample]) < threshold) {
      startSample++;
    }

    let endSample = len - 1;
    while (endSample > startSample && Math.abs(data[endSample]) < threshold) {
      endSample--;
    }

    if (startSample >= endSample) return buffer;

    const padStart = Math.round(0.04 * sampleRate);
    const padEnd = Math.round(0.06 * sampleRate);
    startSample = Math.max(0, startSample - padStart);
    endSample = Math.min(len - 1, endSample + padEnd);

    // Build kept sample ranges while capping any internal silence between two sentences to max 0.25s
    const minSilenceToCompress = Math.round(0.32 * sampleRate);
    const targetGapSamples = Math.round(0.25 * sampleRate);
    const keepRanges = [];

    let cursor = startSample;
    let totalKept = 0;
    let i = startSample;
    while (i <= endSample) {
      if (Math.abs(data[i]) < threshold) {
        const silStart = i;
        while (i <= endSample && Math.abs(data[i]) < threshold) {
          i++;
        }
        const silLen = i - silStart;
        if (silLen > minSilenceToCompress) {
          const halfKeep = Math.floor(targetGapSamples / 2);
          const beforeEnd = silStart + halfKeep;
          if (beforeEnd > cursor) {
            keepRanges.push([cursor, beforeEnd]);
            totalKept += beforeEnd - cursor;
          }
          cursor = i - (targetGapSamples - halfKeep);
        }
      } else {
        i++;
      }
    }
    if (endSample + 1 > cursor) {
      keepRanges.push([cursor, endSample + 1]);
      totalKept += endSample + 1 - cursor;
    }

    if (totalKept <= 0 || totalKept >= len - Math.round(0.05 * sampleRate)) {
      return buffer;
    }

    const trimmed = audioCtx.createBuffer(buffer.numberOfChannels, totalKept, sampleRate);
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const src = buffer.getChannelData(ch);
      const dst = trimmed.getChannelData(ch);
      let writeOffset = 0;
      for (const [rStart, rEnd] of keepRanges) {
        dst.set(src.subarray(rStart, rEnd), writeOffset);
        writeOffset += rEnd - rStart;
      }
    }
    return trimmed;
  } catch (e) {
    return buffer;
  }
}

/**
 * Create a silent buffer
 */
export function createSilentBuffer(audioCtx, durationSec = 3) {
  const rate = audioCtx.sampleRate || 44100;
  return audioCtx.createBuffer(1, Math.floor(rate * durationSec), rate);
}

/**
 * Synthesize soothing Indian Storytelling BGM (Warm Tanpura Drone + Gentle Raag Bhupali Flute/Sitar Notes + Soft Scene Chimes)
 * Runs dynamically for any story length (new stories & all previously saved old projects) without overpowering voiceover.
 */
function createStorytellingBgmBuffer(audioCtx, durationSec, sceneStartTimes = []) {
  const rate = audioCtx.sampleRate || 44100;
  const totalSamples = Math.max(1, Math.floor(rate * durationSec));
  const buf = audioCtx.createBuffer(1, totalSamples, rate);
  const data = buf.getChannelData(0);

  // 1. Warm Tanpura / Harmonium-like drone (Sa - Pa - Sa)
  const f1 = 130.81;
  const f2 = 196.0;
  const f3 = 261.63;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / rate;
    const fadeIn = Math.min(1, t / 0.9);
    const fadeOut = Math.min(1, Math.max(0, (durationSec - t) / 1.4));
    const breath = 0.76 + 0.24 * Math.sin(2 * Math.PI * 0.16 * t);

    const drone =
      0.52 * Math.sin(2 * Math.PI * f1 * t) +
      0.30 * Math.sin(2 * Math.PI * f2 * t) +
      0.18 * Math.sin(2 * Math.PI * f3 * t);

    data[i] = drone * 0.038 * fadeIn * fadeOut * breath;
  }

  // 2. Gentle Raag Bhupali melodic notes (C4, D4, E4, G4, A4, C5) every ~2.1s
  const melodyNotes = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 329.63, 392.0, 523.25, 440.0];
  const noteStepSec = 2.1;
  let noteIdx = 0;
  for (let nt = 0.25; nt < durationSec - 0.8; nt += noteStepSec) {
    const freq = melodyNotes[noteIdx % melodyNotes.length];
    noteIdx++;
    const startIdx = Math.floor(nt * rate);
    const noteLen = Math.min(totalSamples - startIdx, Math.floor(rate * 1.9));
    for (let j = 0; j < noteLen; j++) {
      const dt = j / rate;
      const env = Math.sin(Math.min(1, dt / 0.18) * (Math.PI / 2)) * Math.exp(-dt * 1.9);
      const tone =
        0.75 * Math.sin(2 * Math.PI * freq * dt) +
        0.25 * Math.sin(2 * Math.PI * (freq * 2) * dt);
      data[startIdx + j] = Math.max(-0.95, Math.min(0.95, data[startIdx + j] + tone * env * 0.032));
    }
  }

  // 3. Soft temple chime at each scene transition
  sceneStartTimes.forEach((ct) => {
    if (typeof ct !== "number" || ct < 0 || ct >= durationSec) return;
    const startIdx = Math.floor(ct * rate);
    const chimeLen = Math.min(totalSamples - startIdx, Math.floor(rate * 1.2));
    for (let j = 0; j < chimeLen; j++) {
      const dt = j / rate;
      const env = Math.exp(-dt * 3.8) * Math.min(1, dt / 0.015);
      const bell =
        0.65 * Math.sin(2 * Math.PI * 523.25 * dt) +
        0.35 * Math.sin(2 * Math.PI * 1046.5 * dt);
      data[startIdx + j] = Math.max(-0.95, Math.min(0.95, data[startIdx + j] + bell * env * 0.042));
    }
  });

  return buf;
}

/**
 * Synthesize cheerful, bouncy YouTube Kids Cartoon Xylophone/Marimba BGM
 */
function createCartoonBgmBuffer(audioCtx, durationSec, sceneStartTimes = []) {
  const rate = audioCtx.sampleRate || 44100;
  const totalSamples = Math.max(1, Math.floor(rate * durationSec));
  const buf = audioCtx.createBuffer(1, totalSamples, rate);
  const data = buf.getChannelData(0);

  // Playful C-Major xylophone melody (C5, E5, G5, A5, G5, E5, F5, D5, C5, D5, E5, G5)
  const melody = [523.25, 659.25, 783.99, 880.0, 783.99, 659.25, 698.46, 587.33, 523.25, 587.33, 659.25, 783.99];
  const bass = [130.81, 196.0, 174.61, 196.0];
  const beatDur = 0.42;

  let step = 0;
  for (let nt = 0.08; nt < durationSec - 0.3; nt += beatDur) {
    const mFreq = melody[step % melody.length];
    const bFreq = bass[Math.floor(step / 2) % bass.length];
    const startIdx = Math.floor(nt * rate);
    const noteLen = Math.min(totalSamples - startIdx, Math.floor(rate * 0.38));

    const fadeOut = Math.min(1, Math.max(0, (durationSec - nt) / 1.0));
    for (let j = 0; j < noteLen; j++) {
      const dt = j / rate;
      const env = Math.min(1, dt / 0.012) * Math.exp(-dt * 7.5);
      const xylo =
        0.72 * Math.sin(2 * Math.PI * mFreq * dt) +
        0.28 * Math.sin(2 * Math.PI * (mFreq * 2) * dt);
      const bassNote = (step % 2 === 0 ? 0.45 : 0.2) * Math.sin(2 * Math.PI * bFreq * dt);
      data[startIdx + j] = Math.max(
        -0.95,
        Math.min(0.95, data[startIdx + j] + (xylo * 0.036 + bassNote * 0.022) * env * fadeOut)
      );
    }
    step++;
  }

  // Cheerful cartoon pop/sparkle chime on each scene transition
  sceneStartTimes.forEach((ct) => {
    if (typeof ct !== "number" || ct < 0 || ct >= durationSec) return;
    const startIdx = Math.floor(ct * rate);
    const chimeLen = Math.min(totalSamples - startIdx, Math.floor(rate * 0.45));
    for (let j = 0; j < chimeLen; j++) {
      const dt = j / rate;
      const env = Math.min(1, dt / 0.01) * Math.exp(-dt * 8.0);
      const sweepFreq = 660 + Math.min(1, dt / 0.15) * 330;
      const pop = Math.sin(2 * Math.PI * sweepFreq * dt);
      data[startIdx + j] = Math.max(-0.95, Math.min(0.95, data[startIdx + j] + pop * env * 0.04));
    }
  });

  return buf;
}

/**
 * Load HTMLImageElement from Blob URL or Image URL
 */
export function loadImg(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    // NEVER set crossOrigin on blob: or data: URLs to avoid CORS taints or load failures
    if (typeof src === "string" && !src.startsWith("blob:") && !src.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => {
      console.warn("Failed to load image:", src);
      resolve(null);
    };
    img.src = src;
  });
}

/**
 * Draw rounded rectangle helper
 */
export function roundRect(ctx, x, y, w, h, radius = 12) {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.closePath();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Wrap text into lines with startWordIdx for typewriter word reveal
 */
export function wrapStoryLines(ctx, text, maxWidth) {
  if (!text) return { lines: [], totalWords: 0 };
  const clean = text.replace(/["'“”‘’«»`]/g, "");
  const words = clean
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const lines = [];
  let currentWords = [];
  let currentStartIdx = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = [...currentWords, words[i]].join(" ");
    const metrics = ctx.measureText(testLine);

    if (metrics.width > maxWidth && currentWords.length > 0) {
      lines.push({
        text: currentWords.join(" "),
        words: [...currentWords],
        startWordIdx: currentStartIdx,
      });
      currentWords = [words[i]];
      currentStartIdx = i;
    } else {
      currentWords.push(words[i]);
    }
  }

  if (currentWords.length > 0) {
    lines.push({
      text: currentWords.join(" "),
      words: [...currentWords],
      startWordIdx: currentStartIdx,
    });
  }

  return { lines, totalWords: words.length };
}

/**
 * Draw Audio Waveform Visualizer
 */
export function drawWaveform(ctx, x, y, w, h, t, isPlaying = true, isCartoon = false) {
  ctx.save();
  const bars = 18;
  const barW = Math.max(2, Math.floor((w - (bars - 1) * 3) / bars));
  const startX = x + (w - (bars * barW + (bars - 1) * 3)) / 2;

  // Single shared gradient for all 18 bars (avoids 1,000+ allocations/sec)
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (isCartoon) {
    grad.addColorStop(0, "#fb7185");
    grad.addColorStop(0.5, "#f59e0b");
    grad.addColorStop(1, "#38bdf8");
  } else {
    grad.addColorStop(0, "#fbbf24");
    grad.addColorStop(1, "#f59e0b");
  }
  ctx.fillStyle = grad;

  for (let i = 0; i < bars; i++) {
    const freq = 3.5 + (i % 5) * 1.8;
    const wave = isPlaying ? Math.abs(Math.sin(t * freq + i * 0.45)) : 0.15;
    const barH = Math.max(3, wave * h);
    const bx = startX + i * (barW + 3);
    const by = y + (h - barH) / 2;

    roundRect(ctx, bx, by, barW, barH, isCartoon ? 4 : 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Floating playful sparkles & stars for Kids Cartoon mode
 */
function drawCartoonSparkles(ctx, width, height, t) {
  ctx.save();
  const colors = ["#fde047", "#fb7185", "#38bdf8", "#a78bfa", "#4ade80"];
  for (let i = 0; i < 16; i++) {
    const seedX = ((i * 193) % 100) / 100;
    const seedY = ((i * 317) % 100) / 100;
    const x = seedX * width + Math.sin(t * 1.4 + i) * 18;
    const y = ((seedY * height - t * (18 + (i % 4) * 6)) % height + height) % height;
    const r = 3 + (i % 4) * 1.6;
    ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 3 + i);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draw Ken-Burns animated cover image with authentic 3D cinematic camera drift & push-in zoom
 */
function drawKenBurnsCover(ctx, img, width, height, progress, shotIdx = 0, isCartoon = false, t = 0) {
  if (!img) {
    if (isCartoon) {
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, "#38bdf8");
      grad.addColorStop(0.55, "#bae6fd");
      grad.addColorStop(1, "#fef08a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      const drift = (t * 16) % (width + 200);
      [0, 1, 2].forEach((cIdx) => {
        const cx = ((drift + cIdx * 280) % (width + 200)) - 100;
        const cy = 170 + cIdx * 110;
        ctx.beginPath();
        ctx.arc(cx, cy, 42, 0, Math.PI * 2);
        ctx.arc(cx + 38, cy - 14, 52, 0, Math.PI * 2);
        ctx.arc(cx + 80, cy, 40, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      return;
    }

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#081b3a");
    grad.addColorStop(0.5, "#0b224d");
    grad.addColorStop(1, "#040b1a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  ctx.save();

  // Dynamic continuous motion:
  // 1. Slow, elegant zoom in (scale from 1.06 to 1.19)
  const scale = 1.06 + progress * 0.13;

  // 2. Continuous 3D camera pan / drift depending on shotIdx:
  let panX = 0;
  let panY = 0;

  if (shotIdx % 4 === 0) {
    // Gentle drift from left to right & upward
    panX = (progress - 0.5) * 55;
    panY = -progress * 38;
  } else if (shotIdx % 4 === 1) {
    // Gentle drift from right to left & downward
    panX = -(progress - 0.5) * 55;
    panY = progress * 32;
  } else if (shotIdx % 4 === 2) {
    // Center push-in with gentle horizontal sway
    panX = Math.sin(progress * Math.PI) * 35;
    panY = -progress * 45;
  } else {
    // Diagonal pan
    panX = (progress - 0.5) * 45;
    panY = (progress - 0.5) * 45;
  }

  const imgAspect = img.width / img.height;
  const canvasAspect = width / height;

  let drawW, drawH;
  if (imgAspect > canvasAspect) {
    drawH = height * scale;
    drawW = drawH * imgAspect;
  } else {
    drawW = width * scale;
    drawH = drawW / imgAspect;
  }

  const drawX = (width - drawW) / 2 + panX;
  const drawY = (height - drawH) / 2 + panY;

  ctx.drawImage(img, drawX, drawY, drawW, drawH);

  if (isCartoon) {
    // Keep cartoon artwork bright, vivid, and colorful with only a very subtle warm frame tint
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.08)");
    grad.addColorStop(0.25, "rgba(255, 255, 255, 0)");
    grad.addColorStop(0.75, "rgba(255, 255, 255, 0)");
    grad.addColorStop(1, "rgba(15, 23, 42, 0.22)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else {
    // Cinematic Vignette gradient (center 100% clear & vibrant; subtle top/bottom edges for header & subtitle card legibility)
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "rgba(3, 8, 22, 0.50)");
    grad.addColorStop(0.2, "rgba(3, 8, 22, 0)");
    grad.addColorStop(0.65, "rgba(3, 8, 22, 0)");
    grad.addColorStop(0.85, "rgba(2, 6, 18, 0.65)");
    grad.addColorStop(1, "rgba(1, 4, 12, 0.90)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}

/**
 * Create Story Video Renderer
 */
export async function createStoryVideoRenderer({
  scenes = [],
  aspectRatio = "9:16",
  subtitlePos = "auto", // "auto" | "top" | "center" | "bottom"
  title = "શ્રીમદ્ ભગવદ્ ગીતા બોધ",
  logoSrc = "/icons/logo-circle.png",
  lang = "gu",
  voice = "male",
  videoStyle = "spiritual",
  onProgress = () => {},
}) {
  const isCartoon = videoStyle === "cartoon";
  const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
  const audioCtx = new AudioCtxClass();
  if (audioCtx.state === "suspended") {
    try {
      await audioCtx.resume();
    } catch (e) {
      // ignore
    }
  }

  const dims = ASPECT_RATIOS[aspectRatio] || ASPECT_RATIOS["9:16"];
  const width = dims.width;
  const height = dims.height;
  const isPortrait = dims.isPortrait;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  onProgress({ stage: "init", percent: 10, message: "ચિત્રો અને ઓડિયો લોડ થઈ રહ્યા છે..." });

  // 1. Preload logo from reliable path (Spiritual uses Gita logo; Cartoon uses Masti Junction logo at outro)
  const [imgLogo, imgCartoonLogo] = await Promise.all([
    loadImg(logoSrc || "/icons/logo-circle.png"),
    isCartoon ? loadImg("/icons/masti-junction-logo.jpg") : Promise.resolve(null),
  ]);

  // 2. High-speed parallel preloading of all scenes (images + audio buffers in parallel!)
  let loadedCount = 0;
  const rawLoadedScenes = await Promise.all(
    scenes.map(async (sc, i) => {
      const img = sc.imageSrc ? await loadImg(sc.imageSrc) : null;
      let audioBuf = sc.audioBuffer;
      if (!audioBuf && sc.text) {
        audioBuf = await fetchSceneAudio(
          audioCtx,
          sc.text,
          sc.lang || lang || "gu",
          sc.voice || voice || "male",
          null,
          sc.expressionPrompt || ""
        );
      } else if (!audioBuf) {
        audioBuf = createSilentBuffer(audioCtx, 3);
      }
      audioBuf = trimAudioSilence(audioCtx, audioBuf);
      loadedCount++;
      const pct = Math.min(65, Math.round(15 + (loadedCount / scenes.length) * 50));
      onProgress({
        stage: "scenes",
        percent: pct,
        message: `ઓડિયો અને ચિત્રો તૈયાર થઈ રહ્યા છે (${loadedCount}/${scenes.length})...`,
      });
      return {
        ...sc,
        index: i,
        img,
        audioBuffer: audioBuf,
        duration: audioBuf?.duration || 3,
      };
    })
  );

  // Natural sentence-like pause (~0.4s total with trimmed audio margins) between scenes
  const SCENE_PAUSE = 0.32;
  const INTRO_DUR = 0.15;   // Fast start
  const OUTRO_DUR = 0.45;   // Clean outro

  let currentClock = INTRO_DUR;
  const loadedScenes = [];

  const cardW_measure = isPortrait ? width - 80 : width - 120;
  const fontSize_measure = isPortrait ? 22 : 24;
  ctx.font = `600 ${fontSize_measure}px 'Noto Sans Gujarati', 'Noto Sans Devanagari', 'Mukta', sans-serif`;

  for (let i = 0; i < rawLoadedScenes.length; i++) {
    const sc = rawLoadedScenes[i];
    const duration = sc.duration;
    const startTime = currentClock;
    const endTime = startTime + duration;
    currentClock = endTime + SCENE_PAUSE;

    // Pre-calculate line wrapping once to eliminate 60fps text-measurement overhead!
    const wrappedData = wrapStoryLines(ctx, stripExpressionTags(sc.text), cardW_measure - 50);

    loadedScenes.push({
      ...sc,
      startTime,
      endTime,
      wrappedData,
    });
  }

  const totalDuration = currentClock + OUTRO_DUR;

  const sceneStarts = loadedScenes.map((sc) => sc.startTime);
  const bgmBuf = isCartoon
    ? createCartoonBgmBuffer(audioCtx, totalDuration, sceneStarts)
    : createStorytellingBgmBuffer(audioCtx, totalDuration, sceneStarts);

  // Pre-calculate wrapped Header Pill dimensions so long titles expand the box cleanly without overlapping logo
  const pillW = isPortrait ? width - 80 : Math.min(width - 80, 580);
  const pillX = 40;
  const pillY = isPortrait ? 36 : 28;
  const logoSize = 34;
  const logoPadLeft = 10;
  const logoGap = 10;
  const textAreaLeftOffset = imgLogo ? logoPadLeft + logoSize + logoGap : 18;
  const textAreaRightPad = 16;
  const maxTitleW = pillW - textAreaLeftOffset - textAreaRightPad;

  const headerTitle = title || "શ્રીમદ્ ભગવદ્ ગીતા બોધ";
  const titleFont = `bold ${isPortrait ? "17px" : "16px"} 'Noto Sans Gujarati', 'Mukta', sans-serif`;
  ctx.font = titleFont;
  const wrappedTitle = wrapStoryLines(ctx, headerTitle, maxTitleW);
  const titleLines = wrappedTitle.lines.length > 0 ? wrappedTitle.lines.map((l) => l.text) : [headerTitle];
  const titleLineH = isPortrait ? 23 : 22;
  const pillH = titleLines.length <= 1 ? 44 : Math.max(44, 22 + titleLines.length * titleLineH);
  const pillRadius = Math.min(22, pillH / 2);
  const titleCenterX = pillX + textAreaLeftOffset + maxTitleW / 2;

  onProgress({ stage: "render_ready", percent: 70, message: "રેન્ડરિંગ સેટઅપ તૈયાર છે!" });

  /**
   * Main Frame Render function at time `t` (seconds)
   */
  function renderFrame(t) {
    ctx.clearRect(0, 0, width, height);

    // 1. Identify which scene is active at time t
    let activeScene = null;
    let activeIdx = -1;

    for (let i = 0; i < loadedScenes.length; i++) {
      const sc = loadedScenes[i];
      if (t >= sc.startTime && t < sc.endTime + SCENE_PAUSE) {
        activeScene = sc;
        activeIdx = i;
        break;
      }
    }

    // Default to first scene during intro, or last scene during outro
    if (!activeScene) {
      if (t < loadedScenes[0]?.startTime) {
        activeScene = loadedScenes[0];
        activeIdx = 0;
      } else {
        activeScene = loadedScenes[loadedScenes.length - 1];
        activeIdx = loadedScenes.length - 1;
      }
    }

    // 2. Render Background with crossfade if near boundary
    if (activeScene) {
      const sceneElapsed = Math.max(0, t - activeScene.startTime);
      const sceneProg = Math.min(1, sceneElapsed / (activeScene.duration + SCENE_PAUSE));

      // Check if transitioning in from previous scene
      const FADE_TIME = 0.35;
      if (sceneElapsed < FADE_TIME && activeIdx > 0) {
        const prevScene = loadedScenes[activeIdx - 1];
        drawKenBurnsCover(ctx, prevScene.img, width, height, 1, activeIdx - 1, isCartoon, t);

        ctx.save();
        ctx.globalAlpha = sceneElapsed / FADE_TIME;
        drawKenBurnsCover(ctx, activeScene.img, width, height, sceneProg, activeIdx, isCartoon, t);
        ctx.restore();
      } else {
        drawKenBurnsCover(ctx, activeScene.img, width, height, sceneProg, activeIdx, isCartoon, t);
      }
    }

    if (isCartoon) {
      drawCartoonSparkles(ctx, width, height, t);
    }

    // 3 & 4. Header Pill & Subtitles (ONLY in Spiritual mode; Cartoon mode keeps clean full-screen cartoon art!)
    if (!isCartoon) {
      ctx.save();
      ctx.fillStyle = "rgba(4, 12, 34, 0.55)";
      ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
      ctx.lineWidth = 1.5;
      roundRect(ctx, pillX, pillY, pillW, pillH, pillRadius);
      ctx.fill();
      ctx.stroke();

      if (imgLogo) {
        const logoY = pillY + (pillH - logoSize) / 2;
        ctx.drawImage(imgLogo, pillX + logoPadLeft, logoY, logoSize, logoSize);
      }

      ctx.font = titleFont;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const totalTitleTextH = titleLines.length * titleLineH;
      const firstTitleLineY = pillY + (pillH - totalTitleTextH) / 2 + titleLineH / 2;
      titleLines.forEach((lineText, idx) => {
        const ly = firstTitleLineY + idx * titleLineH;
        ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
        ctx.fillText(lineText, titleCenterX + 1.2, ly + 1.2, maxTitleW);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(lineText, titleCenterX, ly, maxTitleW);
      });

      ctx.restore();
    }

    // 4. Render Active Scene Subtitles (Skipped in Cartoon mode so only the full cartoon image is shown)
    if (!isCartoon && activeScene && t >= activeScene.startTime && t <= activeScene.endTime + 0.2) {
      const elapsed = t - activeScene.startTime;
      const progress = Math.min(1, elapsed / activeScene.duration);

      ctx.save();

      // Card Dimensions based on Aspect Ratio
      let cardX, cardY, cardW, cardH, fontSize, lineSpacing;

      if (isPortrait) {
        // 9:16 Portrait Card
        cardW = width - 80;
        cardH = 210;
        cardX = 40;

        if (subtitlePos === "bottom") cardY = height - cardH - 120;
        else if (subtitlePos === "center") cardY = (height - cardH) / 2;
        else cardY = pillY + pillH + 16; // Dynamic gap beneath top header pill!

        fontSize = 22;
        lineSpacing = 34;
      } else {
        // 16:9 Landscape Card (Cinematic Lower-Third Bar)
        cardW = width - 120;
        cardH = 135;
        cardX = 60;
        cardY = height - cardH - 35;
        fontSize = 24;
        lineSpacing = 34;
      }

      // Card Background (Playful creamy speech-bubble for Cartoon mode vs Glass Box for Spiritual mode)
      if (isCartoon) {
        ctx.fillStyle = "rgba(255, 251, 235, 0.94)";
        ctx.strokeStyle = "#fb923c";
        ctx.lineWidth = 3;
      } else {
        ctx.fillStyle = "rgba(4, 14, 38, 0.45)";
        ctx.strokeStyle = "rgba(251, 191, 36, 0.40)";
        ctx.lineWidth = 1.5;
      }
      roundRect(ctx, cardX, cardY, cardW, cardH, isCartoon ? 26 : 20);
      ctx.fill();
      ctx.stroke();

      // Setup typography (pre-computed wrapping to avoid real-time layout thrashing)
      ctx.font = `600 ${fontSize}px 'Noto Sans Gujarati', 'Noto Sans Devanagari', 'Mukta', sans-serif`;
      const wrapped = activeScene.wrappedData || wrapStoryLines(ctx, stripExpressionTags(activeScene.text), cardW - 50);
      const lines = wrapped.lines;
      const totalWords = wrapped.totalWords;

      // Narrator speech progression: matches spoken words accurately with 0.15s start latency
      const effectiveElapsed = Math.max(0, elapsed - 0.15);
      const effectiveDuration = Math.max(0.1, activeScene.duration - 0.25);
      const speechProg = Math.min(1, effectiveElapsed / effectiveDuration);
      const wordsSpoken = Math.floor(speechProg * totalWords);

      // Clipping region inside card
      ctx.save();
      roundRect(ctx, cardX + 15, cardY + 12, cardW - 30, cardH - 40, 12);
      ctx.clip();

      const totalTextH = lines.length * lineSpacing;
      const visibleH = cardH - 50;

      let scrollY = 0;
      if (totalTextH > visibleH) {
        let activeLineIdx = 0;
        for (let i = 0; i < lines.length; i++) {
          if (wordsSpoken >= lines[i].startWordIdx) {
            activeLineIdx = i;
          }
        }
        const targetScroll = activeLineIdx * lineSpacing - visibleH / 2 + lineSpacing / 2;
        scrollY = Math.max(0, Math.min(totalTextH - visibleH + 10, targetScroll));
      }

      const verticalCentering = totalTextH < visibleH ? Math.max(0, (visibleH - totalTextH) / 2) : 0;
      const startY = cardY + 42 + verticalCentering - scrollY;

      lines.forEach((lineObj, idx) => {
        const lineY = startY + idx * lineSpacing;
        if (lineY < cardY - 20 || lineY > cardY + cardH + 20) return;

        if (lineObj.startWordIdx > wordsSpoken) return;

        const fullLineWidth = ctx.measureText(lineObj.text).width;
        let currentX = Math.max(cardX + 25, (width - fullLineWidth) / 2);

        lineObj.words.forEach((word, wIdx) => {
          const globalWordIdx = lineObj.startWordIdx + wIdx;
          const wordWithSpace = word + " ";
          const wordWidth = ctx.measureText(wordWithSpace).width;

          // Pure typewriter reveal: Only display word when narrator reaches it (word-by-word)
          if (globalWordIdx <= wordsSpoken) {
            if (isCartoon) {
              ctx.fillStyle = "#1e1b4b";
              ctx.fillText(word, currentX, lineY);
            } else {
              // High-speed crisp drop shadow (0ms CPU Gaussian blur overhead)
              ctx.fillStyle = "rgba(0, 0, 0, 0.9)";
              ctx.fillText(word, currentX + 1.2, lineY + 1.2);
              ctx.fillStyle = "#ffffff";
              ctx.fillText(word, currentX, lineY);
            }
          }

          currentX += wordWidth;
        });
      });

      ctx.restore();

      // Waveform at bottom of card
      drawWaveform(ctx, width / 2 - 110, cardY + cardH - 24, 220, 14, t, true, isCartoon);

      ctx.restore();
    }

    // 5. Outro Screen (Playful Cartoon Outro vs Spiritual Outro)
    const tOutroStart = totalDuration - OUTRO_DUR;
    if (t >= tOutroStart) {
      const outElapsed = t - tOutroStart;
      const outAlpha = Math.min(1, outElapsed / 0.6);

      ctx.save();
      ctx.globalAlpha = outAlpha;

      if (isCartoon) {
        const outGrad = ctx.createLinearGradient(0, 0, 0, height);
        outGrad.addColorStop(0, "rgba(14, 165, 233, 0.92)");
        outGrad.addColorStop(1, "rgba(249, 115, 22, 0.92)");
        ctx.fillStyle = outGrad;
      } else {
        ctx.fillStyle = "rgba(3, 10, 30, 0.85)";
      }
      ctx.fillRect(0, 0, width, height);

      const outroLogo = isCartoon ? (imgCartoonLogo || imgLogo) : imgLogo;
      const logoSize = isCartoon ? (isPortrait ? 190 : 155) : (isPortrait ? 130 : 100);
      const logoX = width / 2 - logoSize / 2;
      const logoY = height / 2 - (isCartoon ? (isPortrait ? 160 : 125) : (isPortrait ? 120 : 90));

      if (outroLogo) {
        if (isCartoon) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(width / 2, logoY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(outroLogo, logoX, logoY, logoSize, logoSize);
          ctx.restore();
        } else {
          ctx.drawImage(outroLogo, logoX, logoY, logoSize, logoSize);
        }
      }

      ctx.font = `bold ${isPortrait ? "28px" : "24px"} 'Noto Sans Devanagari', 'Mukta', sans-serif`;
      ctx.textAlign = "center";
      const outroTextY = logoY + logoSize + (isCartoon ? 48 : 55);
      const mainOutroText = isCartoon
        ? "🌟 Masti Junction • આભાર! 🌟"
        : "॥ ૐ શ્રીકૃષ્ણાર્પણમસ્તુ ॥";
      ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
      ctx.fillText(mainOutroText, width / 2 + 1.5, outroTextY + 1.5);
      ctx.fillStyle = isCartoon ? "#fef08a" : "#fbbf24";
      ctx.fillText(mainOutroText, width / 2, outroTextY);

      ctx.font = `600 ${isPortrait ? "20px" : "18px"} 'Noto Sans Gujarati', 'Mukta', sans-serif`;
      const subtitleTextY = logoY + logoSize + 100;
      const displayTitle = isCartoon
        ? `${title || "બાળ વાર્તા"} • 👍 Like & Subscribe!`
        : title || "ગીતા જ્ઞાન - જીવન બોધ";
      ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
      ctx.fillText(displayTitle, width / 2 + 1.2, subtitleTextY + 1.2);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(displayTitle, width / 2, subtitleTextY);

      ctx.restore();
    }
  }

  function close() {
    try {
      if (audioCtx.state !== "closed") {
        audioCtx.close();
      }
    } catch (e) {
      // ignore
    }
  }

  return {
    canvas,
    audioCtx,
    loadedScenes,
    bgmBuf,
    totalDuration,
    renderFrame,
    close,
  };
}

/**
 * Standard MediaRecorder Video Export
 */
async function exportStoryVideoMediaRecorder({
  scenes = [],
  aspectRatio = "9:16",
  subtitlePos = "auto",
  title = "શ્રીમદ્ ભગવદ્ ગીતા બોધ",
  logoSrc = "/icons/logo-circle.png",
  lang = "gu",
  voice = "male",
  videoStyle = "spiritual",
  onProgress = () => {},
}) {
  const isCartoon = videoStyle === "cartoon";
  const renderer = await createStoryVideoRenderer({
    scenes,
    aspectRatio,
    subtitlePos,
    title,
    logoSrc,
    lang,
    voice,
    videoStyle,
    onProgress,
  });

  const { canvas, audioCtx, loadedScenes, bgmBuf, totalDuration, renderFrame, close } = renderer;

  onProgress({ stage: "recording", percent: 0, message: "વિડીયો રેકોર્ડિંગ શરૂ થઈ રહ્યું છે..." });

  // Ensure AudioContext is actively running before capturing stream
  try {
    if (audioCtx.state === "suspended") {
      await audioCtx.resume();
    }
  } catch (e) {
    console.warn("AudioContext resume failed:", e);
  }

  const destNode = audioCtx.createMediaStreamDestination();

  // Keep audio stream continuously active with sub-audible oscillator (-80dB) so MediaRecorder never drops initial audio
  const silentOsc = audioCtx.createOscillator();
  const silentGain = audioCtx.createGain();
  silentGain.gain.value = 0.0001;
  silentOsc.connect(silentGain);
  silentGain.connect(destNode);
  try {
    silentOsc.start();
  } catch (e) {
    // ignore
  }

  // Pre-render frame 0 so the canvas stream has an active bitmap
  renderFrame(0);

  // 25 FPS standard cinema/reels framerate (silky smooth, lightweight, hardware optimized)
  const canvasStream = canvas.captureStream(25);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...destNode.stream.getAudioTracks(),
  ]);

  // Hardware accelerated codec priority: MP4 (H.264 / AVC1) & VP8 encode 3x-4x faster than software VP9!
  const candidateTypes = [
    "video/mp4;codecs=avc1,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/webm;codecs=vp9,opus",
  ];

  let recorder = null;
  let mimeType = "";

  for (const type of candidateTypes) {
    if (typeof MediaRecorder.isTypeSupported === "function" && !MediaRecorder.isTypeSupported(type)) {
      continue;
    }
    try {
      recorder = new MediaRecorder(combinedStream, {
        mimeType: type,
        videoBitsPerSecond: 2000000, // 2.0 Mbps optimal for mobile & desktop hardware encoder
      });
      mimeType = type;
      break;
    } catch (e) {
      console.warn(`MediaRecorder failed with type ${type}:`, e);
    }
  }

  if (!recorder) {
    try {
      recorder = new MediaRecorder(combinedStream);
      mimeType = recorder.mimeType || "video/webm";
    } catch (err) {
      close();
      throw new Error(`બ્રાઉઝરમાં વિડિઓ રેકોર્ડિંગ સપોર્ટ ઉપલબ્ધ નથી: ${err?.message || err?.name || err}`);
    }
  }

  const recordedChunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      recordedChunks.push(e.data);
    }
  };

  return new Promise((resolve, reject) => {
    let stopped = false;

    recorder.onstop = async () => {
      stopped = true;
      try {
        silentOsc.stop();
      } catch (e) {}
      close();

      onProgress({
        stage: "finalizing",
        percent: 99,
        message: "વિડીયો મેટાડેટા (ડ્યુરેશન) તૈયાર થઈ રહ્યું છે...",
      });

      const isMp4 = mimeType.toLowerCase().includes("mp4");
      const ext = isMp4 ? "mp4" : "webm";
      const rawBlob = new Blob(recordedChunks, { type: mimeType.split(";")[0] || (isMp4 ? "video/mp4" : "video/webm") });

      let blob = rawBlob;
      try {
        blob = await fixVideoDuration(rawBlob, totalDuration, mimeType);
      } catch (patchErr) {
        console.warn("Could not patch video duration metadata:", patchErr);
      }

      resolve({ blob, ext, mimeType, duration: totalDuration });
    };

    recorder.onerror = (e) => {
      stopped = true;
      try {
        silentOsc.stop();
      } catch (err) {}
      close();

      const detailed =
        e?.error?.message ||
        e?.error?.name ||
        e?.message ||
        e?.name ||
        "મીડિયા રેકોર્ડરમાં ક્ષતિ આવી";
      console.error("MediaRecorder error:", e);
      reject(new Error(detailed));
    };

    try {
      recorder.start(1000);
    } catch (startErr) {
      try {
        silentOsc.stop();
      } catch (e) {}
      close();
      reject(new Error(`રેકોર્ડિંગ શરૂ કરવામાં નિષ્ફળ: ${startErr?.message || startErr?.name || startErr}`));
      return;
    }

    // Wait 150ms for MediaRecorder audio/video pipeline to warm up BEFORE starting Scene 1 audio
    setTimeout(() => {
      if (stopped || recorder.state !== "recording") return;

      const startTime = audioCtx.currentTime + 0.05;
      if (bgmBuf) {
        const bgmSource = audioCtx.createBufferSource();
        bgmSource.buffer = bgmBuf;
        bgmSource.connect(destNode);
        bgmSource.start(startTime);
      }
      loadedScenes.forEach((sc) => {
        if (sc.audioBuffer) {
          const source = audioCtx.createBufferSource();
          source.buffer = sc.audioBuffer;
          source.connect(destNode);
          source.start(startTime + sc.startTime);
        }
      });

      const startPerfTime = performance.now() + 50;
      const TARGET_FPS = 25;
      const FRAME_MS = 1000 / TARGET_FPS;
      let lastRenderPerf = 0;

      function recordLoop() {
        if (stopped || recorder.state !== "recording") return;

        const perfNow = performance.now();
        const elapsedSinceRender = perfNow - lastRenderPerf;

        // Stable 25 FPS frame interval eliminates GPU overload and frame drops
        if (elapsedSinceRender >= FRAME_MS) {
          lastRenderPerf = perfNow - (elapsedSinceRender % FRAME_MS);
          const now = Math.max(0, (perfNow - startPerfTime) / 1000);
          renderFrame(now);

          const remainingSec = Math.max(0, Math.ceil(totalDuration - now));
          const percent = Math.min(99, Math.floor((now / totalDuration) * 100));
          onProgress({
            stage: "recording",
            percent,
            message: `વિડીયો એન્કોડ થઈ રહ્યો છે: ${percent}% (અંદાજે ${remainingSec} સેકન્ડ બાકી)...`,
          });

          if (now >= totalDuration) {
            setTimeout(() => {
              try {
                if (recorder.state === "recording") {
                  recorder.stop();
                }
              } catch (stopErr) {
                console.warn("Error stopping recorder:", stopErr);
              }
            }, 80);
            return;
          }
        }

        requestAnimationFrame(recordLoop);
      }

      requestAnimationFrame(recordLoop);
    }, 150);
  });
}

/**
 * High-Level Video Export Engine (Standard MediaRecorder for Windows & Mobile)
 */
export async function exportStoryVideo(options) {
  return await exportStoryVideoMediaRecorder(options);
}

/**
 * Synthesize and Combine Audio of all scenes into a downloadable .WAV file
 */
export async function exportStoryAudioWav({
  scenes = [],
  lang = "gu",
  voice = "male",
  videoStyle = "spiritual",
  onProgress = () => {},
}) {
  const isCartoon = videoStyle === "cartoon";
  const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
  const audioCtx = new AudioCtxClass();
  if (audioCtx.state === "suspended") {
    try {
      await audioCtx.resume();
    } catch (e) {
      // ignore
    }
  }

  const buffers = [];
  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    onProgress({
      percent: Math.round(((i + 1) / scenes.length) * 80),
      message: `સીન ${i + 1}/${scenes.length} ઓડિયો જનરેટ થઈ રહ્યો છે...`,
    });

    let buf = sc.audioBuffer;
    if (!buf && sc.text) {
      buf = await fetchSceneAudio(audioCtx, sc.text, sc.lang || lang, sc.voice || voice, null, sc.expressionPrompt || "");
    }
    if (buf) {
      buffers.push(buf);
    }
  }

  onProgress({ percent: 90, message: "ઓડિયો મર્જ થઈ રહ્યો છે..." });
  const merged = concatenateAudioBuffers(audioCtx, buffers, 0.2);
  if (!merged) {
    audioCtx.close();
    throw new Error("કોઈ ઓડિયો જનરેટ થયો નથી.");
  }

  onProgress({ percent: 98, message: "WAV ફાઇલ તૈયાર થઈ રહી છે..." });
  const wavBlob = audioBufferToWav(merged);
  audioCtx.close();
  return wavBlob;
}
