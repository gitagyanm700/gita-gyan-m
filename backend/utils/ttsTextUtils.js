const crypto = require("crypto");

// Map language and preferred voice to Microsoft Neural voices
const VOICE_MAP = {
  gu: {
    male: "gu-IN-NiranjanNeural",
    female: "gu-IN-DhwaniNeural",
  },
  hi: {
    male: "hi-IN-MadhurNeural",
    female: "hi-IN-SwaraNeural",
  },
  en: {
    male: "en-IN-PrabhatNeural",
    female: "en-IN-NeerjaNeural",
  },
  sa: {
    male: "hi-IN-MadhurNeural",
    female: "hi-IN-SwaraNeural",
  },
};

function removeHtml(text) {
  if (!text) return "";
  return String(text)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(div|p|li|blockquote|h[1-6]|tr)>/gi, "\n")
    .replace(/<(div|p|li|blockquote|h[1-6]|tr)[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim();
}

/**
 * Matches frontend audioCache.js extractCleanTextForSpeech identically so
 * server-side precache/warmup/batch/download share 100% of the same MD5 keys.
 */
function extractCleanTextForSpeech(htmlString) {
  if (!htmlString) return "";
  try {
    const preprocessed = String(htmlString)
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(p|div|li|h[1-6])>/gi, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&");
    let text = preprocessed.replace(/<[^>]*>/g, "");
    text = text.replace(/\s*[:：]\s*/g, ", ");
    text = text.replace(/[•\-\*]/g, " ");
    text = text.replace(/\s*([,।\.!?])\s*([,।\.!?])+/g, "$1");
    text = text.replace(/\s+/g, " ").trim();
    return text;
  } catch (e) {
    return String(htmlString).replace(/<[^>]*>/g, " ").trim();
  }
}

/**
 * Matches frontend audioCache.js formatSanskritForSpeech identically.
 */
function formatSanskritForSpeech(shlokObj) {
  if (!shlokObj) return "";
  let plain = removeHtml(shlokObj.sanskrit || "");
  if (!plain && (shlokObj.sanskritLine1 || shlokObj.sanskritLine2)) {
    plain = [shlokObj.sanskritLine1, shlokObj.sanskritLine2].filter(Boolean).join("\n");
  }
  plain = plain.replace(/[॥\|]\s*[\d\.\-०-९]+\s*[॥\|]/g, "।");
  const rawLines = plain
    .split(/\n+/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const rhythmLines = rawLines
    .map((line, idx, arr) => {
      const cleanLine = line.replace(/[|।॥]+$/g, "").trim();
      const words = cleanLine.split(/\s+/).filter((w) => !/^[|।॥\d\.\-०-९]+$/.test(w));
      const isLastLine = idx === arr.length - 1;
      // Line 1 ends with gentle comma pause so Line 2 starts immediately without dead awkward gap!
      const endMark = isLastLine ? " ।" : ",";
      if (words.length >= 4) {
        const half = Math.ceil(words.length / 2);
        const pada1 = words.slice(0, half).join(" ");
        const pada2 = words.slice(half).join(" ");
        return `${pada1}, ${pada2}${endMark}`;
      } else if (words.length > 0) {
        return `${words.join(" ")}${endMark}`;
      }
      return "";
    })
    .filter(Boolean);

  return rhythmLines.join(" ");
}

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

function normalizeTtsInputText(text) {
  if (!text || typeof text !== "string" || !text.trim()) return "";
  let cleanText = text.trim();
  cleanText = cleanText.replace(/<[^>]*>/g, " ");
  cleanText = cleanText.replace(/&nbsp;/gi, " ");
  cleanText = cleanText.replace(/&amp;/gi, " and ");
  cleanText = cleanText.replace(/[&<>]/g, " ");
  // Convert newlines between sentences into smooth sentence flow without awkward Edge TTS breaks
  cleanText = cleanText.replace(/\r?\n+/g, " ");
  // Strip quotation marks (which cause Edge TTS to awkwardly pause before and after words)
  cleanText = cleanText.replace(/["'“”‘’«»`]/g, "");
  // Replace hyphens, em dashes, en dashes between words with a space so words flow smoothly without mid-sentence pauses
  cleanText = cleanText.replace(/[\u2014\u2013\-_—–]+/g, " ");
  // Strip parentheses and brackets
  cleanText = cleanText.replace(/[\(\)\[\]\{\}]/g, " ");
  // Replace colons, semicolons with soft commas
  cleanText = cleanText.replace(/\s*[:;：；]\s*/g, ", ");
  // Replace multiple dots / ellipses (...) with a single period
  cleanText = cleanText.replace(/\.{2,}/g, ".");
  // Normalize repeated punctuation marks like ",," or "..," to single
  cleanText = cleanText.replace(/\s*([,।\.!?])\s*([,।\.!?])+/g, "$1");
  return cleanText.replace(/\s+/g, " ").trim();
}

function getTtsSynthesisParams(text, lang = "gu", customRate = null, voice = "male") {
  const cleanText = normalizeTtsInputText(text);
  if (!cleanText) return null;

  const voiceLang = VOICE_MAP[lang] ? lang : "gu";
  const voiceGender = normalizeVoiceGender(voice);
  const femaleBaseVoices = new Set(["female", "baby_girl", "baby_boy", "cartoon_chipmunk", "cartoon_dadi"]);
  const baseGender = femaleBaseVoices.has(voiceGender) ? "female" : "male";
  const selectedVoice =
    (VOICE_MAP[voiceLang] && VOICE_MAP[voiceLang][baseGender]) ||
    VOICE_MAP[voiceLang].male;

  let pitch = lang === "sa" ? "-1Hz" : "+0Hz";
  if (voiceGender === "baby_girl") {
    pitch = "+52Hz";
  } else if (voiceGender === "baby_boy") {
    pitch = "+22Hz";
  } else if (voiceGender === "cartoon_chipmunk") {
    pitch = "+78Hz";
  } else if (voiceGender === "cartoon_dadi") {
    pitch = "-18Hz";
  } else if (voiceGender === "cartoon_dada") {
    pitch = "-22Hz";
  } else if (voiceGender === "cartoon_hero") {
    pitch = "+18Hz";
  }

  const prosodyOptions = {
    rate: customRate !== null && customRate !== undefined ? customRate : lang === "sa" ? "+0%" : "+6%",
    pitch,
  };

  const cacheKey = crypto
    .createHash("md5")
    .update(`${selectedVoice}:${prosodyOptions.rate}:${prosodyOptions.pitch}:${cleanText}`)
    .digest("hex");

  return { cleanText, voiceLang, selectedVoice, prosodyOptions, cacheKey };
}

/**
 * Build canonical speech tasks for a shloka matching the frontend audio cache keys.
 */
function buildShlokTtsTasks(shloka, languages = ["gu"]) {
  if (!shloka) return [];
  const tasks = [];
  const ch = shloka.chapterNumber;
  const sh = shloka.shlokNumber;

  const saText = formatSanskritForSpeech(shloka);
  if (saText) {
    const params = getTtsSynthesisParams(saText, "sa", "+0%");
    if (params) {
      tasks.push({
        label: `Ch ${ch} Sh ${sh} [Sanskrit]`,
        text: saText,
        cleanText: params.cleanText,
        lang: "sa",
        rate: "+0%",
        cacheKey: params.cacheKey,
      });
    }
  }

  for (const lang of languages) {
    const rawTr =
      (lang === "en"
        ? shloka.translationEn
        : lang === "hi"
        ? shloka.translationHi
        : shloka.translation) || shloka.translation;
    const trText = extractCleanTextForSpeech(rawTr);
    if (trText) {
      const params = getTtsSynthesisParams(trText, lang, "+6%");
      if (params) {
        tasks.push({
          label: `Ch ${ch} Sh ${sh} [Translation:${lang}]`,
          text: trText,
          cleanText: params.cleanText,
          lang,
          rate: "+6%",
          cacheKey: params.cacheKey,
        });
      }
    }

    const rawMsg =
      (lang === "en" ? shloka.messageEn : lang === "hi" ? shloka.messageHi : shloka.message) ||
      shloka.message;
    const msgText = extractCleanTextForSpeech(rawMsg);
    if (msgText) {
      const params = getTtsSynthesisParams(msgText, lang, "+6%");
      if (params) {
        tasks.push({
          label: `Ch ${ch} Sh ${sh} [Message:${lang}]`,
          text: msgText,
          cleanText: params.cleanText,
          lang,
          rate: "+6%",
          cacheKey: params.cacheKey,
        });
      }
    }
  }

  return tasks;
}

module.exports = {
  VOICE_MAP,
  removeHtml,
  extractCleanTextForSpeech,
  formatSanskritForSpeech,
  normalizeTtsInputText,
  getTtsSynthesisParams,
  buildShlokTtsTasks,
};
