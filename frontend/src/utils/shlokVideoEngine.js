/**
 * ====================================================================
 * BHAGAVAD GITA - 9:16 HD CINEMATIC MULTI-SHOT VIDEO ENGINE
 * Multi-Language (Gujarati / Hindi / English)
 * Continuous Multi-Shot Montage: Background changes every 2 to 3 seconds!
 * Pure Typewriter Live Speech Reveal: Words appear as spoken (unspoken words hidden)
 * 100% 9:16 Vertical 3D Mythological Scenes Only (No Chapter or App Backgrounds)
 * Clean Text Formatting (HTML stripped, bulleted lists, decoded entities)
 * Teleprompter Auto-Scroll Subtitles (Zero text overflow)
 * Synchronized Typewriter / Karaoke Golden Highlighting
 * Clean Scene Exits (Shloka fades out -> Translation fades out -> Message)
 * Pure Client-Side GPU Canvas + Web Audio + MediaRecorder (Zero Server Cost)
 * ====================================================================
 */

import { getValidToken } from "./authHelper.js";
import { fixVideoDuration } from "./videoDurationFixer.js";
import { fetchSceneAudio } from "./storyVideoEngine.js";

// Pure 9:16 Vertical 3D Mythological Master Scenes (10 Unique Proper Scenes - Zero Duplicates)
export const SCENE_IMAGES = {
  dhritarashtraPalace: "/images/scenes/scene_dhritarashtra_sanjaya_v916.jpg",
  duryodhanaDrona: "/images/scenes/scene_duryodhana_dronacharya_v916.jpg",
  kurukshetraConch: "/images/scenes/scene_kurukshetra_conch_armies_v916.jpg",
  arjunaGrief: "/images/scenes/scene_arjuna_grief_chariot_v916.jpg",
  battleChariot: "/images/scenes/scene_krishna_arjuna_battle_chariot_v916.jpg",
  krishnaUpdesh: "/images/scenes/scene_krishna_updesh_v916.jpg",
  krishnaVishwaroop: "/images/scenes/scene_krishna_vishwaroop_v916.jpg",
  guidanceMentor: "/images/scenes/scene_guidance_mentor_guru_v916.jpg",
  karmaAction: "/images/scenes/scene_karma_action_duty_v916.jpg",
  peaceMeditation: "/images/scenes/scene_peace_meditation_mind_v916.jpg",

  // Compatibility aliases
  dhritarashtraThrone: "/images/scenes/scene_dhritarashtra_sanjaya_v916.jpg",
  dronaMaster: "/images/scenes/scene_duryodhana_dronacharya_v916.jpg",
  conchWarrior: "/images/scenes/scene_kurukshetra_conch_armies_v916.jpg",
  arjunaSorrow: "/images/scenes/scene_arjuna_grief_chariot_v916.jpg",
  krishnaArjunaBattleChariot: "/images/scenes/scene_krishna_arjuna_battle_chariot_v916.jpg",
  battleChariotCloseup: "/images/scenes/scene_krishna_arjuna_battle_chariot_v916.jpg",
  krishnaChariotDivine: "/images/scenes/scene_krishna_arjuna_battle_chariot_v916.jpg",
  chariotHorses: "/images/scenes/scene_krishna_arjuna_battle_chariot_v916.jpg",
  krishnaFace: "/images/scenes/scene_krishna_updesh_v916.jpg",
  vishwaroopCosmic: "/images/scenes/scene_krishna_vishwaroop_v916.jpg",
  guruRishi: "/images/scenes/scene_guidance_mentor_guru_v916.jpg",
  dharmaWheel: "/images/scenes/scene_karma_action_duty_v916.jpg",
  omLotus: "/images/scenes/scene_peace_meditation_mind_v916.jpg",
  defaultBg: "/images/scenes/scene_krishna_updesh_v916.jpg",
  logo: "/icons/logo-circle.png",
};

/**
 * Cloudinary Live Scenes Cache & Fetcher
 */
let cloudScenesCache = null;
let cloudScenesCacheTime = 0;
const CLOUD_SCENES_TTL_MS = 5 * 60 * 1000; // Refresh every 5 minutes so newly uploaded scenes appear automatically

export async function fetchCloudScenes(forceRefresh = false) {
  if (cloudScenesCache && !forceRefresh && Date.now() - cloudScenesCacheTime < CLOUD_SCENES_TTL_MS) {
    return cloudScenesCache;
  }

  const isLocalHost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1");

  const endpoints = isLocalHost
    ? ["http://localhost:5000", "https://bhagavad-gita-backend-jy1a.onrender.com"]
    : ["https://bhagavad-gita-backend-jy1a.onrender.com"];

  for (const base of endpoints) {
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), base.includes("localhost") ? 1500 : 12000);
      const res = await fetch(`${base}/api/scenes${forceRefresh ? "?refresh=true" : ""}`, {
        signal: ctrl.signal,
      });
      clearTimeout(tid);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.scenes) && data.scenes.length > 0) {
          cloudScenesCache = data.scenes.map((s) => s.url);
          cloudScenesCacheTime = Date.now();
          return cloudScenesCache;
        }
      }
    } catch (err) {
      console.warn(`Could not fetch cloud scenes from ${base}:`, err.message);
    }
  }
  return cloudScenesCache;
}

/**
 * Clean HTML strings into pure readable plain text
 */
export function cleanHtmlText(html) {
  if (!html) return "";
  let text = String(html);

  // 1. Convert block tags & line breaks
  text = text
    .replace(/<br\s*[\/]?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<\/li>/gi, "")
    .replace(/<\/ul>/gi, "\n")
    .replace(/<\/ol>/gi, "\n");

  // 2. Strip all remaining HTML tags and inline attributes
  text = text.replace(/<[^>]*>/g, "");

  // 3. Decode common HTML entities
  text = text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&ndash;/gi, "-")
    .replace(/&mdash;/gi, "—")
    .replace(/&#\d+;/gi, (m) => {
      const code = parseInt(m.slice(2, -1), 10);
      return !isNaN(code) ? String.fromCharCode(code) : " ";
    });

  // 4. Normalize whitespace
  text = text
    .split("\n")
    .map((line) => line.trim().replace(/[ \t]+/g, " "))
    .filter((line) => line.length > 0)
    .join("\n");

  return text.trim();
}

/**
 * Intelligent Sanskrit Shloka Verse Formatter
 * Accurately parses shlokas into 2 authentic, beautifully balanced lines.
 * Handles Devanagari dandas (। / ॥), ASCII pipes (| / ||), newlines, and strips speaker intro text
 * (since speaker is already displayed in the speaker badge above the card).
 */
export function getSanskritLines(shlok, sNum = 1) {
  if (shlok.sanskritLine1 && shlok.sanskritLine2) {
    return [
      cleanHtmlText(shlok.sanskritLine1).trim(),
      cleanHtmlText(shlok.sanskritLine2).trim(),
    ];
  }

  const raw = cleanHtmlText(shlok.sanskrit || "").trim();
  // Normalize all pipe variations to Vedic dandas
  const normalized = raw
    .replace(/\|\|/g, "॥")
    .replace(/\|/g, "।")
    .replace(/\s+/g, " ");

  // Split by danda, double danda, or newline
  const rawParts = normalized
    .split(/[।॥\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  // Filter out any standalone shloka numbers like '15', '१५'
  const textParts = rawParts.filter((p) => !/^[\d०-૯0-9\s]+$/.test(p));

  // Convert shloka number to Devanagari numerals
  const devNum = String(sNum).replace(/[0-9]/g, (d) => "०१२३४५६७૮૯"[d] || "०१२३४५६७८९"[d] || d);

  if (textParts.length === 0) {
    return [raw];
  }

  // If there are 3 or more parts and one of them is speaker info (e.g. 'अर्जुन उवाच'),
  // filter it out since it's already shown in the speaker badge!
  const nonSpeakerParts = textParts.filter(
    (p) => !/(श्रीभगवान|अर्जुन|धृतराष्ट्र|सञ्जय|युधिष्ठिर)?\s*उवाच/i.test(p)
  );
  const partsToUse = nonSpeakerParts.length >= 2 ? nonSpeakerParts : textParts;

  if (partsToUse.length === 1) {
    // If only 1 long line without dandas, split evenly across words into 2 lines
    const words = partsToUse[0].split(/\s+/).filter(Boolean);
    if (words.length >= 4) {
      const mid = Math.ceil(words.length / 2);
      return [
        words.slice(0, mid).join(" ") + " ।",
        words.slice(mid).join(" ") + ` ॥ ${devNum} ॥`,
      ];
    }
    return [partsToUse[0] + ` ॥ ${devNum} ॥`];
  } else if (partsToUse.length === 2) {
    return [
      partsToUse[0].replace(/[।॥]+$/, "").trim() + " ।",
      partsToUse[1].replace(/[।॥]+$/, "").trim() + ` ॥ ${devNum} ॥`,
    ];
  } else {
    // 3 or more lines: format each line cleanly
    return partsToUse.map((tp, idx) => {
      const cleanTp = tp.replace(/[।॥]+$/, "").trim();
      return idx === partsToUse.length - 1 ? cleanTp + ` ॥ ${devNum} ॥` : cleanTp + " ।";
    });
  }
}

/**
 * Intelligent Multi-Shot 3D Scene Sequence Generator for all shlokas
 * Returns exclusively 9:16 vertical 3D mythological scene shots (changing every 2-3s)
 */
export function detectShlokScenes(shlok, cloudPool = null) {
  const speaker = String(shlok.speaker || shlok.speakerGu || shlok.speakerHi || "").toLowerCase();
  const chNum = Number(shlok.chapterNumber) || 1;
  const sNum = Number(shlok.shlokNumber) || 1;

  const rawMsg = String(shlok.message || shlok.messageGu || shlok.messageHi || shlok.messageEn || "");
  const cleanMsg = cleanHtmlText(rawMsg).toLowerCase();

  // -------------------------------------------------------------
  // 1. SCENE 1 SHOTS (Shloka Recitation & Speaker Context)
  // -------------------------------------------------------------
  let scene1Shots = [
    SCENE_IMAGES.krishnaUpdesh,
    SCENE_IMAGES.battleChariot,
    SCENE_IMAGES.karmaAction,
    SCENE_IMAGES.peaceMeditation,
  ];
  let scene1Name = "શ્રીકૃષ્ણ દિવ્ય ઉપદેશ";
  let speakerRole = "શ્રીભગવાન";

  if (speaker.includes("ધૃતરાષ્ટ્ર") || speaker.includes("धृतराष्ट्र") || speaker.includes("dhritarashtra")) {
    scene1Shots = [
      SCENE_IMAGES.dhritarashtraPalace,
      SCENE_IMAGES.kurukshetraConch,
      SCENE_IMAGES.battleChariot,
      SCENE_IMAGES.krishnaUpdesh,
    ];
    scene1Name = "હસ્તિનાપુર રાજદરબાર (ધૃતરાષ્ટ્ર & સંજય)";
    speakerRole = "ધૃતરાષ્ટ્ર";
  } else if (speaker.includes("સંજય") || speaker.includes("संजय") || speaker.includes("sanjaya")) {
    speakerRole = "સંજય";
    if (chNum === 1 && sNum >= 2 && sNum <= 11) {
      scene1Shots = [
        SCENE_IMAGES.duryodhanaDrona,
        SCENE_IMAGES.kurukshetraConch,
        SCENE_IMAGES.battleChariot,
        SCENE_IMAGES.dhritarashtraPalace,
      ];
      scene1Name = "દુર્યોધન & દ્રોણાચાર્ય (કુરુક્ષેત્ર)";
    } else if (chNum === 1 && sNum >= 12 && sNum <= 27) {
      scene1Shots = [
        SCENE_IMAGES.kurukshetraConch,
        SCENE_IMAGES.battleChariot,
        SCENE_IMAGES.duryodhanaDrona,
        SCENE_IMAGES.krishnaUpdesh,
      ];
      scene1Name = "કુરુક્ષેત્ર મહાયુદ્ધ શંખનાદ & સૈન્ય વ્યૂહ";
    } else if ((chNum === 1 && sNum >= 47) || (chNum === 2 && sNum <= 10)) {
      scene1Shots = [
        SCENE_IMAGES.arjunaGrief,
        SCENE_IMAGES.battleChariot,
        SCENE_IMAGES.krishnaUpdesh,
        SCENE_IMAGES.guidanceMentor,
      ];
      scene1Name = "અર્જુન વિષાદ (રથ પર શોકગ્રસ્ત)";
    } else {
      scene1Shots = [
        SCENE_IMAGES.kurukshetraConch,
        SCENE_IMAGES.battleChariot,
        SCENE_IMAGES.krishnaUpdesh,
        SCENE_IMAGES.karmaAction,
      ];
      scene1Name = "કુરુક્ષેત્ર રણભૂમિ દ્રશ્ય";
    }
  } else if (speaker.includes("અર્જુન") || speaker.includes("अर्जुन") || speaker.includes("arjuna")) {
    speakerRole = "અર્જુન";
    if (chNum === 1 || (chNum === 2 && sNum <= 10)) {
      scene1Shots = [
        SCENE_IMAGES.arjunaGrief,
        SCENE_IMAGES.battleChariot,
        SCENE_IMAGES.krishnaUpdesh,
        SCENE_IMAGES.guidanceMentor,
      ];
      scene1Name = "અર્જુન વિષાદ (ગાંડીવ ધનુષ ત્યાગ)";
    } else if (chNum === 10 || chNum === 11) {
      scene1Shots = [
        SCENE_IMAGES.krishnaVishwaroop,
        SCENE_IMAGES.krishnaUpdesh,
        SCENE_IMAGES.peaceMeditation,
        SCENE_IMAGES.karmaAction,
      ];
      scene1Name = "વિશ્વરૂપ દર્શન પ્રાર્થના";
    } else {
      scene1Shots = [
        SCENE_IMAGES.arjunaGrief,
        SCENE_IMAGES.battleChariot,
        SCENE_IMAGES.krishnaUpdesh,
        SCENE_IMAGES.peaceMeditation,
      ];
      scene1Name = "અર્જુન જિજ્ઞાસા & સંવાદ";
    }
  } else {
    // Shri Bhagavan (Lord Krishna)
    speakerRole = "શ્રીભગવાન";
    if (chNum === 11) {
      scene1Shots = [
        SCENE_IMAGES.krishnaVishwaroop,
        SCENE_IMAGES.krishnaUpdesh,
        SCENE_IMAGES.peaceMeditation,
        SCENE_IMAGES.karmaAction,
      ];
      scene1Name = "વિરાટ વિશ્વરૂપ દર્શન";
    } else if (chNum === 6) {
      scene1Shots = [
        SCENE_IMAGES.peaceMeditation,
        SCENE_IMAGES.guidanceMentor,
        SCENE_IMAGES.krishnaUpdesh,
        SCENE_IMAGES.karmaAction,
      ];
      scene1Name = "ધ્યાનયોગ & મનની સ્થિરતા";
    } else if (chNum === 3 || chNum === 5) {
      scene1Shots = [
        SCENE_IMAGES.karmaAction,
        SCENE_IMAGES.battleChariot,
        SCENE_IMAGES.krishnaUpdesh,
        SCENE_IMAGES.guidanceMentor,
      ];
      scene1Name = "નિષ્કામ કર્મયોગ પથ";
    } else if (chNum === 10) {
      scene1Shots = [
        SCENE_IMAGES.krishnaVishwaroop,
        SCENE_IMAGES.krishnaUpdesh,
        SCENE_IMAGES.peaceMeditation,
        SCENE_IMAGES.karmaAction,
      ];
      scene1Name = "વિભૂતિયોગ (દિવ્ય ઐશ્વર્ય)";
    } else {
      scene1Shots = [
        SCENE_IMAGES.krishnaUpdesh,
        SCENE_IMAGES.battleChariot,
        SCENE_IMAGES.karmaAction,
        SCENE_IMAGES.peaceMeditation,
      ];
      scene1Name = "શ્રીકૃષ્ણ દિવ્ય ઉપદેશ";
    }
  }

  // -------------------------------------------------------------
  // 2. SCENE 2 SHOTS (Translation Context & Verse Action)
  // -------------------------------------------------------------
  let scene2Shots = [
    SCENE_IMAGES.krishnaUpdesh,
    SCENE_IMAGES.battleChariot,
    SCENE_IMAGES.kurukshetraConch,
    SCENE_IMAGES.karmaAction,
  ];
  let scene2Name = "દિવ્ય અર્થબોધ";

  if (chNum === 1 && sNum === 1) {
    scene2Shots = [
      SCENE_IMAGES.dhritarashtraPalace,
      SCENE_IMAGES.kurukshetraConch,
      SCENE_IMAGES.battleChariot,
      SCENE_IMAGES.krishnaUpdesh,
    ];
    scene2Name = "ધર્મક્ષેત્ર કુરુક્ષેત્ર પૂછપરછ";
  } else if (chNum === 1 && sNum >= 2 && sNum <= 11) {
    scene2Shots = [
      SCENE_IMAGES.duryodhanaDrona,
      SCENE_IMAGES.kurukshetraConch,
      SCENE_IMAGES.battleChariot,
      SCENE_IMAGES.dhritarashtraPalace,
    ];
    scene2Name = "દુર્યોધન-દ્રોણાચાર્ય સંવાદ & સૈન્ય નિરીક્ષણ";
  } else if (chNum === 1 && sNum >= 12 && sNum <= 27) {
    scene2Shots = [
      SCENE_IMAGES.kurukshetraConch,
      SCENE_IMAGES.battleChariot,
      SCENE_IMAGES.duryodhanaDrona,
      SCENE_IMAGES.krishnaUpdesh,
    ];
    scene2Name = "રણશિંગા, ઢોલ & દિવ્ય શંખનાદ";
  } else if (chNum === 1 && sNum >= 28) {
    scene2Shots = [
      SCENE_IMAGES.arjunaGrief,
      SCENE_IMAGES.battleChariot,
      SCENE_IMAGES.kurukshetraConch,
      SCENE_IMAGES.krishnaUpdesh,
    ];
    scene2Name = "અર્જુનનો શોક & આત્મીય મોહ";
  } else if (chNum === 2 && sNum <= 10) {
    scene2Shots = [
      SCENE_IMAGES.arjunaGrief,
      SCENE_IMAGES.krishnaUpdesh,
      SCENE_IMAGES.battleChariot,
      SCENE_IMAGES.guidanceMentor,
    ];
    scene2Name = "અર્જુન શરણાગતિ & વિષાદ";
  } else if (chNum === 2 && sNum > 10) {
    scene2Shots = [
      SCENE_IMAGES.krishnaUpdesh,
      SCENE_IMAGES.peaceMeditation,
      SCENE_IMAGES.karmaAction,
      SCENE_IMAGES.guidanceMentor,
    ];
    scene2Name = "આત્મા અમર છે - સાંખ્ય દર્શન";
  } else if (chNum === 3 || chNum === 5) {
    scene2Shots = [
      SCENE_IMAGES.karmaAction,
      SCENE_IMAGES.battleChariot,
      SCENE_IMAGES.krishnaUpdesh,
      SCENE_IMAGES.guidanceMentor,
    ];
    scene2Name = "કર્મણ્યેવાધિકારસ્તે - કર્મયોગ";
  } else if (chNum === 6) {
    scene2Shots = [
      SCENE_IMAGES.peaceMeditation,
      SCENE_IMAGES.guidanceMentor,
      SCENE_IMAGES.krishnaUpdesh,
      SCENE_IMAGES.karmaAction,
    ];
    scene2Name = "ધ્યાનયોગ & આત્મસંયમ";
  } else if (chNum === 10 || chNum === 11) {
    scene2Shots = [
      SCENE_IMAGES.krishnaVishwaroop,
      SCENE_IMAGES.krishnaUpdesh,
      SCENE_IMAGES.peaceMeditation,
      SCENE_IMAGES.karmaAction,
    ];
    scene2Name = "અનંત બ્રહ્માંડ - વિશ્વરૂપ દર્શન";
  } else {
    scene2Shots = [
      SCENE_IMAGES.krishnaUpdesh,
      SCENE_IMAGES.battleChariot,
      SCENE_IMAGES.karmaAction,
      SCENE_IMAGES.peaceMeditation,
    ];
    scene2Name = "ભગવાન શ્રીકષ્ણનો દિવ્ય સંદેશ";
  }

  // -------------------------------------------------------------
  // 3. SCENE 3 SHOTS (Multi-Shot Montage for Gita Life Message)
  // Continuous shot transitions every 2-3 seconds while audio plays!
  // -------------------------------------------------------------
  let scene3Shots = [
    SCENE_IMAGES.guidanceMentor,
    SCENE_IMAGES.karmaAction,
    SCENE_IMAGES.peaceMeditation,
    SCENE_IMAGES.krishnaUpdesh,
    SCENE_IMAGES.battleChariot,
  ];
  let scene3Name = "જીવન માર્ગદર્શન & ગુરુ શરણ";

  const mentorKeywords = [
    "માર્ગદર્શક", "ગુરુ", "સહારો", "સલાહ", "મેન્ટર", "ડર", "ભય", "અસુરક્ષા", "ગભરાઈ",
    "આશ્રય", "શરણ", "અનુભવી", "પક્ષપાત", "મોહ", "સ્વાર્થ", "मार्गदर्शक", "गुरु", "डर", "भय",
    "mentor", "guide", "guidance", "fear", "insecurity", "counsel", "teacher"
  ];
  const karmaKeywords = [
    "કર્મ", "મહેનત", "પરિશ્રમ", "કર્તવ્ય", "ફળ", "પરિણામ", "કામ", "પુરુષાર્થ",
    "ધ્યેય", "કર્મયોગ", "સફળતા", "પ્રયત્ન", "કંપની", "મેનેજર", "પ્રમોશન", "कर्म", "मेहनत",
    "कर्तव्य", "फल", "action", "duty", "work", "effort", "karma", "success"
  ];
  const peaceKeywords = [
    "મન", "શાંતિ", "ધ્યાન", "સ્થિરતા", "વિચારો", "એકાગ્રતા", "સંયમ", "ધીરજ", "મન શાંત",
    "તણાવ", "તટસ્થ", "તટસ્થતા", "शांत", "मन", "ध्यान", "स्थिरता", "एकाग्रता", "peace",
    "mind", "meditation", "calm", "focus", "patience", "mental"
  ];
  const devotionKeywords = [
    "ભક્તિ", "શ્રદ્ધા", "સમર્પણ", "વિશ્વાસ", "ઈશ્વર", "ભગવાન", "કૃષ્ણ", "બ્રહ્માંડ",
    "પરમાત્મા", "આત્મા", "भक्ति", "श्रद्धा", "समर्पण", "भगवान", "ईश्वर", "devotion",
    "faith", "surrender", "god", "divine", "universe"
  ];
  const griefKeywords = [
    "શોક", "દુઃખ", "હતાશા", "નિરાશા", "ચિંતા", "વિષાદ", "ઉદાસી", "શोक", "दुःख",
    "grief", "sadness", "depression"
  ];

  if (mentorKeywords.some((k) => cleanMsg.includes(k))) {
    scene3Name = "જીવન માર્ગદર્શન & ગુરુ શરણ";
    scene3Shots = [
      chNum === 1 && sNum === 2 ? SCENE_IMAGES.duryodhanaDrona : SCENE_IMAGES.guidanceMentor,
      SCENE_IMAGES.krishnaUpdesh,
      SCENE_IMAGES.karmaAction,
      SCENE_IMAGES.peaceMeditation,
      SCENE_IMAGES.battleChariot,
    ];
  } else if (karmaKeywords.some((k) => cleanMsg.includes(k))) {
    scene3Name = "કર્મયોગ & સતત પુરુષાર્થ";
    scene3Shots = [
      SCENE_IMAGES.karmaAction,
      SCENE_IMAGES.battleChariot,
      SCENE_IMAGES.krishnaUpdesh,
      SCENE_IMAGES.guidanceMentor,
      SCENE_IMAGES.peaceMeditation,
    ];
  } else if (peaceKeywords.some((k) => cleanMsg.includes(k))) {
    scene3Name = "માનસિક શાંતિ & ધ્યાન યોગ";
    scene3Shots = [
      SCENE_IMAGES.peaceMeditation,
      SCENE_IMAGES.guidanceMentor,
      SCENE_IMAGES.krishnaUpdesh,
      SCENE_IMAGES.karmaAction,
      SCENE_IMAGES.battleChariot,
    ];
  } else if (devotionKeywords.some((k) => cleanMsg.includes(k))) {
    scene3Name = "ઈશ્વર ભક્તિ & શ્રદ્ધા સમર્પણ";
    scene3Shots = [
      SCENE_IMAGES.krishnaVishwaroop,
      SCENE_IMAGES.peaceMeditation,
      SCENE_IMAGES.krishnaUpdesh,
      SCENE_IMAGES.karmaAction,
      SCENE_IMAGES.guidanceMentor,
    ];
  } else if (griefKeywords.some((k) => cleanMsg.includes(k))) {
    scene3Name = "હતાશામાંથી મુક્તિ & માર્ગદર્શન";
    scene3Shots = [
      SCENE_IMAGES.arjunaGrief,
      SCENE_IMAGES.guidanceMentor,
      SCENE_IMAGES.krishnaUpdesh,
      SCENE_IMAGES.peaceMeditation,
      SCENE_IMAGES.karmaAction,
    ];
  }

  // Select EXACTLY 15 distinct images for this video (unique combination for every shloka)
  let video10Shots = [];
  if (cloudPool && Array.isArray(cloudPool) && cloudPool.length > 0) {
    // Deterministic pseudo-random shuffle per shloka so every single video has a completely unique mix
    const pool = [...cloudPool];
    let seed = chNum * 7919 + sNum * 104729;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    video10Shots = pool.slice(0, 15);
  } else {
    const combinedDefaults = [
      ...scene1Shots,
      ...scene2Shots,
      ...scene3Shots,
      SCENE_IMAGES.krishnaUpdesh,
      SCENE_IMAGES.battleChariot,
      SCENE_IMAGES.karmaAction,
      SCENE_IMAGES.peaceMeditation,
      SCENE_IMAGES.krishnaVishwaroop,
      SCENE_IMAGES.guidanceMentor,
      SCENE_IMAGES.duryodhanaDrona,
      SCENE_IMAGES.dhritarashtraPalace,
      SCENE_IMAGES.kurukshetraConch,
      SCENE_IMAGES.arjunaGrief,
    ];
    video10Shots = [...new Set(combinedDefaults)].filter(Boolean).slice(0, 15);
  }

  // Assign distinct slices of these 15 images to scenes
  scene1Shots = video10Shots.slice(0, 3);
  scene2Shots = video10Shots.slice(3, 6);
  scene3Shots = video10Shots.slice(6, 15);

  return {
    video10Shots,
    scene1Shots,
    scene2Shots,
    scene3Shots,
    scene1: video10Shots[0],
    scene2: video10Shots[3] || video10Shots[0],
    scene3: video10Shots[5] || video10Shots[0],
    scene1Name,
    scene2Name,
    scene3Name,
    speakerRole,
  };
}

/**
 * Preload an HTMLImageElement safely
 */
function preloadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve({ src, img });
    img.onerror = () => {
      const fallback = new Image();
      fallback.crossOrigin = "anonymous";
      fallback.onload = () => resolve({ src, img: fallback });
      fallback.onerror = () => resolve({ src, img: null });
      fallback.src = SCENE_IMAGES.defaultBg;
    };
    img.src = src;
  });
}

/**
 * Fetch Audio Buffer from TTS API
 */
async function fetchAudioBuffer(audioCtx, chNum, sNum, type, lang) {
  try {
    const token = getValidToken();
    const isLocalHost =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1");
    const base = isLocalHost
      ? "http://localhost:5000"
      : "https://bhagavad-gita-backend-jy1a.onrender.com";

    const res = await fetch(
      `${base}/api/tts/download/shlok/${chNum}/${sNum}?type=${type}&lang=${lang}&smooth=true`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }
    );

    if (!res.ok) {
      throw new Error(`Audio fetch failed: ${res.statusText}`);
    }

    const arrayBuffer = await res.arrayBuffer();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    return audioBuffer;
  } catch (err) {
    console.warn(`Could not load audio for ${type} (${lang}):`, err);
    return null;
  }
}

/**
 * Fallback silent audio buffer
 */
function createSilentBuffer(audioCtx, durationSec = 5) {
  const rate = audioCtx.sampleRate || 44100;
  return audioCtx.createBuffer(1, Math.floor(rate * durationSec), rate);
}

/**
 * Strip emojis/symbols so TTS speaks clean natural sentences
 */
function cleanTextForTts(str) {
  if (!str) return "";
  return String(str)
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, " ")
    .replace(/[•|॥।]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Generate a shloka-specific Viral Hook Question across 15+ life themes
 * Never hardcodes "1 શ્લોક" — always uses exact Chapter & Shlok number.
 */
function getShlokViralHook(shlok, lang, chNum, sNum) {
  const textBlob = cleanHtmlText(
    `${shlok.message || ""} ${shlok.messageHi || ""} ${shlok.messageEn || ""} ${shlok.translation || ""} ${shlok.translationHi || ""} ${shlok.translationEn || ""}`
  ).toLowerCase();

  const themeRules = [
    { key: "anger", re: /ક્રોધ|ગુસ્સો|क्रोध|गुस्सा|anger|wrath|rage/ },
    { key: "soul_death", re: /આત્મા|મૃત્યુ|દેહ|શરીર|અમર|आत्मा|मृत्यु|शरीर|soul|death|immortal|body/ },
    { key: "karma", re: /કર્મ|ફળ|ફરજ|કાર્ય|નિષ્કામ|कर्म|फल|कर्तव्य|karma|duty|action|work|result/ },
    { key: "mind", re: /મન|ચંચળ|વિચાર|શાંત|શાંતિ|मन|चंचल|शांत|शांति|mind|restless|peace|overthink/ },
    { key: "fear_grief", re: /દુઃખ|ભય|ડર|શોક|ચિંતા|રોવું|दुःख|भय|डर|शोक|चिंता|grief|fear|sorrow|anxiety/ },
    { key: "focus_discipline", re: /અભ્યાસ|એકાગ્રતા|સંયમ|ઇન્દ્રિય|ધ્યાન|योग|अभ्यास|संयम|इन्द्रिय|focus|discipline|meditat|senses/ },
    { key: "ego_pride", re: /અહંકાર|અભિમાન|ઘમંડ|अहंकार|अभिमान|ego|pride|arrogance/ },
    { key: "desire_greed", re: /કામ|લોભ|લાલચ|ઇચ્છા|વાસના|काम|लोभ|लालच|इच्छा|desire|greed|lust|craving/ },
    { key: "confusion_decision", re: /ધર્મ|અધર્મ|નિર્ણય|મૂંઝવણ|સંશય|શંકા|धर्म|निर्णय|संशय|doubt|confusion|decision|dharma/ },
    { key: "equality_balance", re: /સુખ|દુઃખ|હાર|જીત|સમતા|લાભ|હાનિ|सुख|हार|जीत|समता|success|failure|balance|equanimity/ },
    { key: "bhakti_faith", re: /ભક્તિ|શરણ|શ્રદ્ધા|વિશ્વાસ|પ્રેમ|भक्ति|शरण|श्रद्धा|विश्वास|bhakti|devotion|faith|surrender/ },
    { key: "war_courage", re: /યુદ્ધ|વીરતા|શૂરવીર|કાયરતા|ક્ષત્રિય|લડાઈ|युद्ध|वीर|कायर|battle|courage|warrior|fight/ },
    { key: "knowledge_truth", re: /જ્ઞાન|સત્ય|અજ્ઞાન|બુદ્ધિ|વિવેક|ज्ञान|सत्य|बुद्धि|wisdom|knowledge|truth|intellect/ },
    { key: "detachment", re: /આસક્તિ|મોહ|ત્યાગ|વૈરાગ્ય|आसक्ति|मोह|त्याग|वैराग्य|attachment|detachment|renunciation/ },
    { key: "speech_food_nature", re: /વાણી|આહાર|સત્વ|રજસ|તમસ|ગુણ|वाणी|आहार|सत्व|गुण|speech|food|nature|guna/ },
  ];

  let theme = "wisdom";
  for (const rule of themeRules) {
    if (rule.re.test(textBlob)) {
      theme = rule.key;
      break;
    }
  }

  const pickIdx = (chNum * 31 + sNum * 17) >>> 0;

  const pools = {
    gu: {
      anger: [
        "નાની વાતમાં ગુસ્સો આવે છે?",
        "ક્રોધથી બનેલા કામ બગડે છે?",
        "ગુસ્સા પર કાબૂ કેમ મેળવવો?",
        "ક્રોધ બુદ્ધિ કેમ નાશ કરે છે?",
        "ગુસ્સામાં બોલેલું નુકસાન કરે છે?",
        "શાંત સ્વભાવ કેવી રીતે કેળવવો?",
        "ક્રોધ આવે ત્યારે શું કરવું?",
        "ગુસ્સો સંબંધો તોડી નાખે છે?",
        "ક્રોધ પર જીત કેમ મેળવવી?",
        "અંદરની આગ શાંત કેમ કરવી?",
      ],
      soul_death: [
        "મૃત્યુ પછી બધું ખતમ થાય છે?",
        "આત્માનું સાચું રહસ્ય શું છે?",
        "ખોવાનો ડર કેમ સતાવે છે?",
        "શરીર નાશવંત છે, અમર શું છે?",
        "આત્મા ક્યારેય મરતો નથી?",
        "જીવન અને મૃત્યુનું સત્ય શું?",
        "મૃત્યુનો ડર કેમ દૂર કરવો?",
        "શરીર બદલાય છે, આત્મા નહીં?",
        "સાચો 'હું' કોણ છે?",
        "અમર તત્વની ઓળખ શું છે?",
      ],
      karma: [
        "મહેનત છતાં ફળ નથી મળતું?",
        "પરિણામની ચિંતા સતાવે છે?",
        "સાચું કર્મ કોને કહેવાય?",
        "અપેક્ષા વગર કામ કેમ કરવું?",
        "કર્મનું ફળ ક્યારે મળે છે?",
        "ફરજ નિભાવવામાં આળસ આવે છે?",
        "કર્મથી ભાગવું કેમ ખોટું છે?",
        "કામમાં સફળતાનો મંત્ર શું?",
        "નિષ્કામ કર્મ કેવી રીતે થાય?",
        "ભાગ્ય કર્મથી જ બને છે?",
      ],
      mind: [
        "મન સતત અશાંત રહે છે?",
        "વધુ વિચારોથી થાકી ગયા છો?",
        "ચંચળ મન શાંત કેમ કરવું?",
        "મન મિત્ર છે કે દુશ્મન?",
        "રાત્રે વિચારો ઊંઘ ઉડાડે છે?",
        "મનને કાબૂમાં કેમ રાખવું?",
        "શાંતિ બહાર છે કે અંદર?",
        "મન વારંવાર ભટકી જાય છે?",
        "વિચારોનો બોજ હળવો કેમ કરવો?",
        "સ્થિર મનની શક્તિ શું છે?",
      ],
      fear_grief: [
        "જીવનમાં દુઃખ અને ડર છે?",
        "મુશ્કેલ સમયમાં હાર માની લીધી?",
        "ચિંતામાંથી બહાર કેમ આવવું?",
        "રસ્તો ન દેખાય ત્યારે શું કરવું?",
        "ભવિષ્યનો ડર કેમ લાગે છે?",
        "દુઃખમાં હિંમત કેમ રાખવી?",
        "નિરાશાને કેવી રીતે હરાવવી?",
        "સંકટ સમયે કોનો સહારો લેવો?",
        "આંસુ અને પીડા કેમ થાય છે?",
        "ડર વગર જીવવાનું રહસ્ય શું?",
      ],
      focus_discipline: [
        "કામમાં ધ્યાન લાગતું નથી?",
        "આદતો પર કાબૂ કેમ રાખવો?",
        "અભ્યાસથી અશક્ય શક્ય બને?",
        "એકાગ્રતા વધારવાનો ઉપાય શું?",
        "ઇન્દ્રિયોને વશ કેમ કરવી?",
        "મન વારંવાર વિચલિત થાય છે?",
        "શિસ્ત વગર સફળતા મળે ખરી?",
        "ધ્યાન કેવી રીતે કેન્દ્રિત કરવું?",
        "લક્ષ્ય પર ટકી કેમ રહેવું?",
        "સંયમની સાચી તાકાત શું છે?",
      ],
      ego_pride: [
        "અહંકાર પ્રગતિ રોકી રહ્યો છે?",
        "સફળતા પછી અભિમાન કેમ આવે?",
        "'હું કરું છું' એ ભાવ ખોટો?",
        "નમ્રતા અને અહંકારમાં ફરક શું?",
        "અહંકાર સંબંધો કેમ બગાડે છે?",
        "અભિમાન પતનનું કારણ બને છે?",
        "નિરભિમાની કેવી રીતે બનવું?",
        "તમારી ઓળખ પદથી છે કે ગુણથી?",
        "મોટાઈનો ભ્રમ ક્યારે તૂટે છે?",
        "નમ્ર માણસ કેમ આગળ વધે છે?",
      ],
      desire_greed: [
        "ઇચ્છાઓ ક્યારેય પૂરી થતી નથી?",
        "લોભ માણસને કેમ ફસાવે છે?",
        "દોડમાં શાંતિ ખોવાઈ ગઈ છે?",
        "સાચો સંતોષ ક્યારે મળે છે?",
        "વધુ મેળવવાની ભૂખ કેમ વધે?",
        "લાલચ બુદ્ધિ બગાડી નાખે છે?",
        "સંતોષી જીવન કેમ જીવવું?",
        "ઇચ્છાઓ પર રોક કેમ મૂકવી?",
        "સુખ વસ્તુમાં છે કે મનમાં?",
        "તૃષ્ણાનો અંત કેવી રીતે આવે?",
      ],
      confusion_decision: [
        "સાચો નિર્ણય લેતા મૂંઝાઓ છો?",
        "ધર્મ અને અધર્મ કેમ સમજવો?",
        "મનમાં શંકા હોય તો શું કરવું?",
        "દુવિધામાંથી બહાર કેમ આવવું?",
        "બે રસ્તા વચ્ચે અટવાયા છો?",
        "સાચું અને ખોટું કેમ ઓળખવું?",
        "સંશય જીવન કેમ બગાડે છે?",
        "મુશ્કેલ નિર્ણય કેવી રીતે લેવો?",
        "અંતરાત્માનો અવાજ કેમ સાંભળવો?",
        "મૂંઝવણમાં શ્રીકૃષ્ણ શું કહે છે?",
      ],
      equality_balance: [
        "સુખમાં છકી અને દુઃખમાં તૂટો છો?",
        "હાર-જીતમાં શાંત કેમ રહેવું?",
        "જીવનમાં સંતુલન કેમ રાખવું?",
        "સ્થિતપ્રજ્ઞ અવસ્થા કોને કહેવાય?",
        "નિંદા-પ્રશંસામાં એકસરખા કેમ રહેવું?",
        "લાભ-હાનિથી મન હલી જાય છે?",
        "સુખ-દુઃખ કાયમી નથી હોતા?",
        "દરેક સ્થિતિમાં સ્થિર કેમ રહેવું?",
        "સમતા જ સાચો યોગ છે?",
        "ઉતાર-ચઢાવમાં અડગ કેમ રહેવું?",
      ],
      bhakti_faith: [
        "મુશ્કેલ સમયે ભગવાન સાથે હોય?",
        "સાચી શ્રદ્ધા કોને કહેવાય?",
        "ઈશ્વર પર છોડવાથી શું થાય?",
        "ભગવાનની કૃપા કેમ મળે?",
        "સાચી ભક્તિની રીત કઈ છે?",
        "શ્રદ્ધા વગર શાંતિ મળે ખરી?",
        "પ્રભુને પામવાનો સરળ માર્ગ શું?",
        "ભક્તિથી ડર કેમ દૂર થાય?",
        "ઈશ્વર ક્યાં વસે છે?",
        "સમર્પણની સાચી શક્તિ શું છે?",
      ],
      war_courage: [
        "જવાબદારીથી ભાગવાનું મન થાય?",
        "જીવનની લડાઈમાં હિંમત કેમ રાખવી?",
        "ડર છોડી આગળ કેમ વધવું?",
        "સાચા યોદ્ધાની ઓળખ શું છે?",
        "કાયરતા કેમ નુકસાન કરે છે?",
        "પડકારોનો સામનો કેમ કરવો?",
        "સંઘર્ષ વગર વિજય મળે ખરો?",
        "મજબૂત મનોબળ કેમ બનાવવું?",
        "કર્તવ્ય માટે લડવું જરૂરી છે?",
        "અડગ હિંમત ક્યાંથી આવે છે?",
      ],
      knowledge_truth: [
        "જ્ઞાન અને અજ્ઞાનમાં ફરક શું?",
        "જીવનનું સૌથી મોટું સત્ય શું?",
        "સાચો માર્ગ કેવી રીતે ઓળખવો?",
        "અંધકારમાંથી પ્રકાશ તરફ કેમ જવું?",
        "સાચું જ્ઞાન કોને કહેવાય?",
        "ભ્રમમાંથી બહાર કેમ આવવું?",
        "બુદ્ધિનો સાચો ઉપયોગ શું છે?",
        "સત્ય હંમેશા કેમ જીતે છે?",
        "અજ્ઞાનથી દુઃખ કેમ આવે છે?",
        "વિવેક જીવન કેમ બદલે છે?",
      ],
      detachment: [
        "કોઈનો મોહ દુઃખ આપે છે?",
        "સંબંધોમાં અનાસક્ત કેમ રહેવું?",
        "ત્યાગનો સાચો અર્થ શું છે?",
        "મોહ છૂટે ત્યારે શું બદલાય?",
        "વધુ પડતી આસક્તિ કેમ રડાવે?",
        "પ્રેમ અને મોહમાં ફરક શું?",
        "છોડી દેવાની કળા કેમ શીખવી?",
        "અનાસક્તિથી શાંતિ કેમ મળે?",
        "બધું પકડી રાખવાથી દુઃખ વધે?",
        "બંધનમાંથી મુક્તિ કેવી રીતે મળે?",
      ],
      speech_food_nature: [
        "તમારી વાણી ભાગ્ય બનાવે છે?",
        "સાત્વિક જીવન કેવી રીતે જીવવું?",
        "સ્વભાવ ત્રણ ગુણોથી ચાલે છે?",
        "બોલતા પહેલા શું વિચારવું?",
        "મીઠી વાણીની શક્તિ શું છે?",
        "આહારથી મન કેમ બદલાય છે?",
        "સત્વ, રજસ, તમસ શું છે?",
        "તમારો સ્વભાવ બદલી શકાય છે?",
        "સારી ટેવો જીવન કેમ બનાવે?",
        "દૈવી ગુણો કેવી રીતે કેળવવા?",
      ],
      wisdom: [
        `અધ્યાય ${chNum}, શ્લોક ${sNum} નું રહસ્ય શું?`,
        "ગીતાનો આ ઉપદેશ કેમ ખાસ છે?",
        "શ્રીકૃષ્ણે અહીં શું સમજાવ્યું?",
        "તમારા પ્રશ્નનો જવાબ અહીં છે!",
        "આ શ્લોક જીવન કેમ બદલે છે?",
        "અર્જુનને કઈ મોટી વાત કહી?",
        "આજની સમસ્યાનો ઉકેલ શું છે?",
        "જીવનમાં શાંતિનો મંત્ર કયો?",
        "ગીતાનું આ સત્ય જાણો છો?",
        "આ ઉપદેશ હૃદય સ્પર્શી જશે!",
      ],
    },
    hi: {
      anger: [
        "छोटी बात पर गुस्सा आता है?",
        "क्रोध से बने काम बिगड़ते हैं?",
        "गुस्से पर काबू कैसे पाएं?",
        "क्रोध बुद्धि क्यों नष्ट करता है?",
        "गुस्से के शब्द नुकसान करते हैं?",
        "शांत स्वभाव कैसे बनाएं?",
        "क्रोध आने पर क्या करें?",
        "गुस्सा रिश्ते तोड़ देता है?",
        "क्रोध पर जीत कैसे पाएं?",
        "मन की आग शांत कैसे करें?",
      ],
      soul_death: [
        "मृत्यु के बाद सब खत्म होता है?",
        "आत्मा का असली सच क्या है?",
        "खोने का डर क्यों सताता है?",
        "शरीर नश्वर है, अमर क्या है?",
        "आत्मा कभी नहीं मरती?",
        "जीवन-मृत्यु का सत्य क्या है?",
        "मृत्यु का भय कैसे दूर करें?",
        "शरीर बदलता है, आत्मा नहीं?",
        "असली 'मैं' कौन है?",
        "अमर तत्व की पहचान क्या है?",
      ],
      karma: [
        "मेहनत के बाद फल नहीं मिलता?",
        "परिणाम की चिंता सताती है?",
        "सच्चा कर्म किसे कहते हैं?",
        "बिना इच्छा के काम कैसे करें?",
        "कर्म का फल कब मिलता है?",
        "कर्तव्य में आलस्य आता है?",
        "कर्म से भागना क्यों गलत है?",
        "सफलता का गीता मंत्र क्या है?",
        "निष्काम कर्म कैसे करें?",
        "भाग्य कर्म से ही बनता है?",
      ],
      mind: [
        "मन बार-बार अशांत रहता है?",
        "ज्यादा सोचने से थक गए हैं?",
        "चंचल मन शांत कैसे करें?",
        "मन मित्र है या शत्रु?",
        "रात को विचार नींद उड़ाते हैं?",
        "मन को वश में कैसे रखें?",
        "शांति बाहर है या भीतर?",
        "मन बार-बार भटक जाता है?",
        "विचारों का बोझ कम कैसे करें?",
        "स्थिर मन की शक्ति क्या है?",
      ],
      fear_grief: [
        "जीवन में दुख और डर है?",
        "मुश्किल समय में हार मान ली?",
        "चिंता से बाहर कैसे आएं?",
        "रास्ता न दिखे तो क्या करें?",
        "भविष्य का डर क्यों लगता है?",
        "दुख में हिम्मत कैसे रखें?",
        "निराशा को कैसे हराएं?",
        "संकट में किसका सहारा लें?",
        "पीड़ा और आंसू क्यों आते हैं?",
        "निडर जीने का रहस्य क्या है?",
      ],
      focus_discipline: [
        "काम में ध्यान नहीं लगता?",
        "आदतों पर काबू कैसे रखें?",
        "अभ्यास से असंभव संभव है?",
        "एकाग्रता बढ़ाने का उपाय क्या?",
        "इंद्रियों को वश कैसे करें?",
        "मन बार-बार भटकता है?",
        "अनुशासन बिना सफलता मिलती है?",
        "ध्यान केंद्रित कैसे करें?",
        "लक्ष्य पर टिके कैसे रहें?",
        "संयम की असली ताकत क्या है?",
      ],
      ego_pride: [
        "अहंकार तरक्की रोक रहा है?",
        "सफलता के बाद अभिमान क्यों?",
        "'मैं करता हूँ' यह भाव गलत?",
        "नम्रता और अहंकार में अंतर?",
        "अहंकार रिश्ते क्यों तोड़ता है?",
        "अभिमान पतन का कारण है?",
        "निरभिमानी कैसे बनें?",
        "पहचान पद से है या गुण से?",
        "बड़प्पन का भ्रम कब टूटता है?",
        "नम्र व्यक्ति आगे क्यों बढ़ता है?",
      ],
      desire_greed: [
        "इच्छाएं कभी पूरी नहीं होतीं?",
        "लोभ इंसान को कैसे फंसाता है?",
        "दौड़ में शांति खो गई है?",
        "सच्चा संतोष कब मिलता है?",
        "और पाने की भूख क्यों बढ़ती है?",
        "लालच बुद्धि बिगाड़ देता है?",
        "संतोषी जीवन कैसे जिएं?",
        "इच्छाओं पर रोक कैसे लगाएं?",
        "सुख वस्तु में है या मन में?",
        "तृष्णा का अंत कैसे होता है?",
      ],
      confusion_decision: [
        "सही निर्णय लेने में उलझन है?",
        "धर्म और अधर्म कैसे समझें?",
        "मन में संशय हो तो क्या करें?",
        "दुविधा से बाहर कैसे निकलें?",
        "दो रास्तों के बीच अटके हैं?",
        "सही और गलत कैसे पहचानें?",
        "संशय जीवन क्यों बिगाड़ता है?",
        "कठिन निर्णय कैसे लें?",
        "अंतरात्मा की आवाज कैसे सुनें?",
        "उलझन में श्रीकृष्ण क्या कहते हैं?",
      ],
      equality_balance: [
        "सुख में अहंकार, दुख में टूटते हैं?",
        "हार-जीत में शांत कैसे रहें?",
        "जीवन में संतुलन कैसे रखें?",
        "स्थितप्रज्ञ किसे कहते हैं?",
        "निंदा-प्रशंसा में समान कैसे रहें?",
        "लाभ-हानि से मन हिल जाता है?",
        "सुख-दुख स्थायी नहीं होते?",
        "हर स्थिति में स्थिर कैसे रहें?",
        "समता ही सच्चा योग है?",
        "उतार-चढ़ाव में अडिग कैसे रहें?",
      ],
      bhakti_faith: [
        "कठिन समय में ईश्वर साथ हैं?",
        "सच्ची श्रद्धा किसे कहते हैं?",
        "ईश्वर पर छोड़ने से क्या होता है?",
        "भगवान की कृपा कैसे मिले?",
        "सच्ची भक्ति की रीति क्या है?",
        "श्रद्धा बिना शांति मिलती है?",
        "प्रभु को पाने का सरल मार्ग?",
        "भक्ति से डर कैसे दूर होता है?",
        "ईश्वर कहाँ वास करते हैं?",
        "समर्पण की असली शक्ति क्या है?",
      ],
      war_courage: [
        "जिम्मेदारी से भागने का मन है?",
        "जीवन की लड़ाई में हिम्मत कैसे?",
        "डर छोड़कर आगे कैसे बढ़ें?",
        "सच्चे योद्धा की पहचान क्या?",
        "कायरता नुकसान क्यों करती है?",
        "चुनौतियों का सामना कैसे करें?",
        "संघर्ष बिना जीत मिलती है?",
        "मजबूत मनोबल कैसे बनाएं?",
        "कर्तव्य के लिए लड़ना जरूरी है?",
        "अडिग हिम्मत कहाँ से आती है?",
      ],
      knowledge_truth: [
        "ज्ञान और अज्ञान में अंतर क्या?",
        "जीवन का सबसे बड़ा सत्य क्या?",
        "सही मार्ग कैसे पहचानें?",
        "अंधकार से प्रकाश की ओर कैसे?",
        "सच्चा ज्ञान किसे कहते हैं?",
        "भ्रम से बाहर कैसे आएं?",
        "बुद्धि का सही उपयोग क्या है?",
        "सत्य हमेशा क्यों जीतता है?",
        "अज्ञान से दुख क्यों आता है?",
        "विवेक जीवन कैसे बदलता है?",
      ],
      detachment: [
        "किसी का मोह दुख देता है?",
        "रिश्तों में अनासक्त कैसे रहें?",
        "त्याग का असली अर्थ क्या है?",
        "मोह छूटने पर क्या बदलता है?",
        "ज्यादा लगाव क्यों रुलाता है?",
        "प्रेम और मोह में अंतर क्या?",
        "छोड़ने की कला कैसे सीखें?",
        "अनासक्ति से शांति कैसे मिले?",
        "सब पकड़कर रखने से दुख बढ़ता?",
        "बंधन से मुक्ति कैसे मिलती है?",
      ],
      speech_food_nature: [
        "आपकी वाणी भाग्य बनाती है?",
        "सात्विक जीवन कैसे जिएं?",
        "स्वभाव तीन गुणों से चलता है?",
        "बोलने से पहले क्या सोचें?",
        "मीठी वाणी की शक्ति क्या है?",
        "आहार से मन कैसे बदलता है?",
        "सत्व, रजस, तमस क्या हैं?",
        "अपना स्वभाव बदल सकते हैं?",
        "अच्छी आदतें जीवन बनाती हैं?",
        "दैवी गुण कैसे विकसित करें?",
      ],
      wisdom: [
        `अध्याय ${chNum}, श्लोक ${sNum} का रहस्य क्या?`,
        "गीता का यह उपदेश क्यों खास है?",
        "श्रीकृष्ण ने यहां क्या समझाया?",
        "आपके प्रश्न का उत्तर यहां है!",
        "यह श्लोक जीवन कैसे बदलता है?",
        "अर्जुन को कौन-सी बड़ी बात कही?",
        "आज की समस्या का हल क्या है?",
        "जीवन में शांति का मंत्र क्या?",
        "गीता का यह सत्य जानते हैं?",
        "यह उपदेश दिल छू जाएगा!",
      ],
    },
    en: {
      anger: [
        "Do small things trigger anger?",
        "Does anger ruin your hard work?",
        "How to master your anger?",
        "Why does anger cloud wisdom?",
        "Do angry words cause regret?",
        "How to stay calm inside?",
        "What to do when anger rises?",
        "Does anger break close bonds?",
        "How to win over rage?",
        "How to cool the inner fire?",
      ],
      soul_death: [
        "Does everything end after death?",
        "What is the truth of soul?",
        "Why do we fear loss?",
        "Body fades, what stays eternal?",
        "Can the soul ever die?",
        "What is life and death?",
        "How to lose fear of death?",
        "Body changes, soul stays same?",
        "Who is the real 'You'?",
        "What is truly immortal inside?",
      ],
      karma: [
        "Working hard without results?",
        "Worried about the outcome?",
        "What is true Karma?",
        "How to act without attachment?",
        "When does Karma bear fruit?",
        "Feeling lazy toward duty?",
        "Why is escaping duty wrong?",
        "What is Krishna's success rule?",
        "How to do selfless action?",
        "Does action shape your fate?",
      ],
      mind: [
        "Is your mind always restless?",
        "Tired of endless overthinking?",
        "How to calm a racing mind?",
        "Is mind friend or enemy?",
        "Do thoughts steal your sleep?",
        "How to control the mind?",
        "Is peace outside or inside?",
        "Does your mind wander often?",
        "How to drop mental weight?",
        "What is a steady mind's power?",
      ],
      fear_grief: [
        "Feeling weighed down by fear?",
        "Ready to quit in tough times?",
        "How to rise above worry?",
        "What to do when lost?",
        "Why does the future scare us?",
        "How to stay brave in pain?",
        "How to defeat deep sadness?",
        "Who supports you in crisis?",
        "Why do grief and tears come?",
        "What is the secret to fearlessness?",
      ],
      focus_discipline: [
        "Hard to focus on your goals?",
        "How to control bad habits?",
        "Can steady practice beat anything?",
        "What is the key to focus?",
        "How to master your senses?",
        "Easily distracted every day?",
        "Can success come without discipline?",
        "How to sharpen concentration?",
        "How to stay locked on purpose?",
        "What is self-control's true power?",
      ],
      ego_pride: [
        "Is quiet ego blocking growth?",
        "Why does pride follow success?",
        "Why does 'I did it' hurt?",
        "Humility vs ego: what's different?",
        "Why does ego break relationships?",
        "Does pride lead to downfall?",
        "How to stay truly humble?",
        "Are you your title or character?",
        "When does pride's illusion break?",
        "Why do humble people rise?",
      ],
      desire_greed: [
        "Why are desires never satisfied?",
        "How does greed trap the mind?",
        "Lost peace chasing more?",
        "When does true contentment come?",
        "Why does craving keep growing?",
        "Does greed blind your wisdom?",
        "How to live with contentment?",
        "How to pause endless wants?",
        "Is joy in things or mind?",
        "How does craving finally end?",
      ],
      confusion_decision: [
        "Stuck on a big decision?",
        "How to tell right from wrong?",
        "What to do when doubting?",
        "How to exit mental confusion?",
        "Caught between two paths?",
        "How to spot the truth?",
        "Why does doubt ruin peace?",
        "How to make tough choices?",
        "How to hear your inner voice?",
        "What does Krishna say in doubt?",
      ],
      equality_balance: [
        "High in joy, broken in pain?",
        "Stay calm in win or loss?",
        "How to keep life balanced?",
        "What is true inner stability?",
        "Same in praise and blame?",
        "Shaken by gain and loss?",
        "Are highs and lows temporary?",
        "How to stay steady always?",
        "Is balance the real Yoga?",
        "How to stay unshaken inside?",
      ],
      bhakti_faith: [
        "Does God walk with you?",
        "What is true faith?",
        "What happens when you surrender?",
        "How to receive divine grace?",
        "What is true devotion?",
        "Can peace exist without faith?",
        "What is the simplest path?",
        "How does devotion remove fear?",
        "Where does the Divine live?",
        "What is surrender's true power?",
      ],
      war_courage: [
        "Tempted to run from duty?",
        "How to stay brave in battle?",
        "When to drop fear and act?",
        "What defines a true warrior?",
        "Why does cowardice hurt us?",
        "How to face life's challenges?",
        "Can victory come without struggle?",
        "How to build unshakable grit?",
        "Is fighting for right necessary?",
        "Where does fearless courage come from?",
      ],
      knowledge_truth: [
        "Knowledge vs wisdom: what's different?",
        "What is life's highest truth?",
        "How to see the right path?",
        "How to step into inner light?",
        "What is true knowledge?",
        "How to break free from illusion?",
        "What is wisdom's real use?",
        "Why does truth always win?",
        "Why does ignorance cause pain?",
        "How does discernment change life?",
      ],
      detachment: [
        "Does attachment cause you pain?",
        "How to love without clinging?",
        "What does letting go mean?",
        "What shifts when attachment fades?",
        "Why does clinging bring tears?",
        "Love vs attachment: what's different?",
        "How to learn letting go?",
        "Why does detachment bring peace?",
        "Does holding tight increase pain?",
        "How to feel truly free inside?",
      ],
      speech_food_nature: [
        "Do your words shape destiny?",
        "How to live a sattvic life?",
        "Do three gunas drive nature?",
        "What to think before speaking?",
        "What is kind speech's power?",
        "Does food shape your mind?",
        "What are Sattva, Rajas, Tamas?",
        "Can you transform your nature?",
        "How do daily habits build life?",
        "How to grow divine qualities?",
      ],
      wisdom: [
        `Secret in Chapter ${chNum}, Verse ${sNum}?`,
        "Why is this Gita verse special?",
        "What did Krishna teach here?",
        "Your life answer is right here!",
        "How does this verse shift mindset?",
        "What big truth did Arjuna hear?",
        "Solution to today's stress?",
        "What is Krishna's peace mantra?",
        "Do you know this Gita truth?",
        "This message will touch your heart!",
      ],
    },
  };

  const langPools = pools[lang] || pools.gu;
  const variants = langPools[theme] || langPools.wisdom;
  const headline = variants[pickIdx % variants.length];

  const sublineByLang = {
    gu: `શ્રીમદ્ભગવદ્ગીતા • અધ્યાય ${chNum}, શ્લોક ${sNum} નો દિવ્ય ઉત્તર`,
    hi: `श्रीमद्भगवद्गीता • अध्याय ${chNum}, श्लोक ${sNum} का दिव्य उत्तर`,
    en: `Bhagavad Gita • Chapter ${chNum}, Verse ${sNum} Answer`,
  };
  const watchByLang = {
    gu: "👇 અંત સુધી જોજો • જીવન સંદેશ ખાસ છે",
    hi: "👇 अंत तक देखें • जीवन संदेश खास है",
    en: "👇 Watch Till End for Life Lesson",
  };

  return {
    headline,
    subline: sublineByLang[lang] || sublineByLang.gu,
    watchPrompt: watchByLang[lang] || watchByLang.gu,
  };
}

/**
 * Pick a varied Engagement CTA for the Outro so every video feels fresh
 */
function getVariedOutroCTA(lang, chNum, sNum) {
  const idxSeed = (chNum * 13 + sNum * 7 + Math.floor(Date.now() / 1000)) >>> 0;

  const ctas = {
    gu: [
      {
        comment: "🙏 કોમેન્ટમાં 'જય શ્રી કૃષ્ણ' લખો",
        speech: "કોમેન્ટમાં જય શ્રી કૃષ્ણ જરૂર લખો.",
      },
      {
        comment: "✨ કોમેન્ટમાં 'રાધે રાધે' લખો",
        speech: "કોમેન્ટમાં રાધે રાધે જરૂર લખો.",
      },
      {
        comment: "🌿 કોમેન્ટમાં 'હરે કૃષ્ણ' લખો",
        speech: "કોમેન્ટમાં હરે કૃષ્ણ જરૂર લખો.",
      },
      {
        comment: "🙌 કોમેન્ટમાં 'ૐ નમો ભગવતે વાસુદેવાય' લખો",
        speech: "કોમેન્ટમાં ૐ નમો ભગવતે વાસુદેવાય લખો.",
      },
      {
        comment: "🦚 કોમેન્ટમાં 'જય દ્વારકાધીશ' લખો",
        speech: "કોમેન્ટમાં જય દ્વારકાધીશ જરૂર લખો.",
      },
      {
        comment: "💛 કોમેન્ટમાં 'શ્રી કૃષ્ણ શરણં મમ' લખો",
        speech: "કોમેન્ટમાં શ્રી કૃષ્ણ શરણં મમ લખો.",
      },
      {
        comment: "💬 તમને આ શ્લોક કેવો લાગ્યો? કોમેન્ટમાં જણાવો",
        speech: "તમને આ શ્લોક કેવો લાગ્યો તે કોમેન્ટમાં જણાવો.",
      },
      {
        comment: "💡 આ શ્લોકમાંથી શું શીખ્યા? કોમેન્ટમાં લખો",
        speech: "આ શ્લોકમાંથી તમે શું શીખ્યા તે કોમેન્ટમાં લખો.",
      },
      {
        comment: "🔥 વાત ગમી હોય તો કોમેન્ટમાં 'સત્ય છે' લખો",
        speech: "વાત ગમી હોય તો કોમેન્ટમાં સત્ય છે જરૂર લખો.",
      },
      {
        comment: "❤️ આ ઉપદેશ કોને મોકલશો? કોમેન્ટમાં ટેગ કરો",
        speech: "આ ઉપદેશ તમારા મિત્રને શેર કરો અને કોમેન્ટ કરો.",
      },
      {
        comment: "🌸 મન શાંત થયું હોય તો કોમેન્ટમાં 'ૐ' લખો",
        speech: "મન શાંત થયું હોય તો કોમેન્ટમાં ૐ લખો.",
      },
      {
        comment: "⭐ શું તમે આ વાતથી સહમત છો? કોમેન્ટમાં 'હા' લખો",
        speech: "જો તમે આ વાતથી સહમત છો તો કોમેન્ટમાં હા લખો.",
      },
      {
        comment: "📖 દરરોજ ગીતા જ્ઞાન માટે ફોલો અને કોમેન્ટ કરો",
        speech: "દરરોજ ગીતા જ્ઞાન માટે ફોલો કરો અને કોમેન્ટ કરો.",
      },
      {
        comment: "🙏 શ્રીકૃષ્ણ પર વિશ્વાસ હોય તો 'જય શ્રી હરિ' લખો",
        speech: "શ્રીકૃષ્ણ પર વિશ્વાસ હોય તો કોમેન્ટમાં જય શ્રી હરિ લખો.",
      },
      {
        comment: "✨ આ શ્લોક જીવનમાં ઉતારશો? કોમેન્ટમાં લખો",
        speech: "આ શ્લોક જીવનમાં ઉતારવા માટે કોમેન્ટમાં લખો.",
      },
      {
        comment: "🌼 તમારો મનપસંદ શ્લોક કયો છે? કોમેન્ટમાં જણાવો",
        speech: "તમારો મનપસંદ શ્લોક કયો છે તે કોમેન્ટમાં જણાવો.",
      },
      {
        comment: "🤝 પરિવાર સાથે આ દિવ્ય સંદેશ જરૂર શેર કરો",
        speech: "પરિવાર સાથે આ દિવ્ય સંદેશ જરૂર શેર કરો.",
      },
      {
        comment: "💫 હૃદયને સ્પર્શી ગયું હોય તો ❤️ કોમેન્ટ કરો",
        speech: "જો આ સંદેશ હૃદયને સ્પર્શ્યો હોય તો કોમેન્ટ જરૂર કરો.",
      },
    ],
    hi: [
      {
        comment: "🙏 कमेंट में 'जय श्री कृष्ण' लिखें",
        speech: "कमेंट में जय श्री कृष्ण जरूर लिखें.",
      },
      {
        comment: "✨ कमेंट में 'राधे राधे' लिखें",
        speech: "कमेंट में राधे राधे जरूर लिखें.",
      },
      {
        comment: "🌿 कमेंट में 'हरे कृष्ण' लिखें",
        speech: "कमेंट में हरे कृष्ण जरूर लिखें.",
      },
      {
        comment: "🙌 कमेंट में 'ॐ नमो भगवते वासुदेवाय' लिखें",
        speech: "कमेंट में ॐ नमो भगवते वासुदेवाय लिखें.",
      },
      {
        comment: "🦚 कमेंट में 'जय द्वारकाधीश' लिखें",
        speech: "कमेंट में जय द्वारकाधीश जरूर लिखें.",
      },
      {
        comment: "💛 कमेंट में 'श्री कृष्ण शरणं मम' लिखें",
        speech: "कमेंट में श्री कृष्ण शरणं मम लिखें.",
      },
      {
        comment: "💬 आपको यह श्लोक कैसा लगा? कमेंट में बताएं",
        speech: "आपको यह श्लोक कैसा लगा कमेंट में बताएं.",
      },
      {
        comment: "💡 इस श्लोक से क्या सीखा? कमेंट में लिखें",
        speech: "इस श्लोक से आपने क्या सीखा कमेंट में लिखें.",
      },
      {
        comment: "🔥 बात सही लगी तो कमेंट में 'सत्य है' लिखें",
        speech: "बात सही लगी तो कमेंट में सत्य है लिखें.",
      },
      {
        comment: "❤️ यह उपदेश किसे भेजेंगे? कमेंट में टैग करें",
        speech: "यह उपदेश अपने मित्र को शेयर करें और कमेंट करें.",
      },
      {
        comment: "🌸 मन शांत हुआ हो तो कमेंट में 'ॐ' लिखें",
        speech: "मन शांत हुआ हो तो कमेंट में ॐ लिखें.",
      },
      {
        comment: "⭐ क्या आप सहमत हैं? कमेंट में 'हाँ' लिखें",
        speech: "यदि आप सहमत हैं तो कमेंट में हाँ लिखें.",
      },
      {
        comment: "📖 रोज़ गीता ज्ञान के लिए फॉलो और कमेंट करें",
        speech: "रोज़ गीता ज्ञान के लिए फॉलो और कमेंट करें.",
      },
      {
        comment: "🙏 श्रीकृष्ण पर विश्वास है तो 'जय श्री हरि' लिखें",
        speech: "श्रीकृष्ण पर विश्वास है तो जय श्री हरि लिखें.",
      },
      {
        comment: "✨ क्या आप इसे जीवन में अपनाएंगे? कमेंट करें",
        speech: "क्या आप इसे जीवन में अपनाएंगे कमेंट में बताएं.",
      },
      {
        comment: "🌼 आपका पसंदीदा श्लोक कौन-सा है? कमेंट करें",
        speech: "आपका पसंदीदा श्लोक कौन-सा है कमेंट में बताएं.",
      },
      {
        comment: "🤝 परिवार के साथ यह दिव्य संदेश जरूर शेयर करें",
        speech: "परिवार के साथ यह दिव्य संदेश जरूर शेयर करें.",
      },
      {
        comment: "💫 दिल को छू गया हो तो ❤️ कमेंट करें",
        speech: "यदि यह संदेश दिल को छू गया हो तो कमेंट करें.",
      },
    ],
    en: [
      {
        comment: "🙏 Comment 'Jai Shri Krishna' below",
        speech: "Comment Jai Shri Krishna below.",
      },
      {
        comment: "✨ Comment 'Radhe Radhe' below",
        speech: "Comment Radhe Radhe below.",
      },
      {
        comment: "🌿 Comment 'Hare Krishna' below",
        speech: "Comment Hare Krishna below.",
      },
      {
        comment: "🙌 Comment 'Om Namo Bhagavate Vasudevaya'",
        speech: "Comment Om Namo Bhagavate Vasudevaya.",
      },
      {
        comment: "🦚 Comment 'Jai Dwarkadhish' below",
        speech: "Comment Jai Dwarkadhish below.",
      },
      {
        comment: "💬 How did this verse make you feel? Comment!",
        speech: "Tell us how this verse made you feel in the comments.",
      },
      {
        comment: "💡 What did you learn from this verse? Comment!",
        speech: "Share what you learned from this verse in the comments.",
      },
      {
        comment: "🔥 Agree with Krishna's words? Comment 'True'!",
        speech: "If you agree with Krishna's words, comment True.",
      },
      {
        comment: "❤️ Tag someone who needs this message today!",
        speech: "Tag someone who needs this message today.",
      },
      {
        comment: "🌸 Feeling peaceful? Drop an 'Om' in comments!",
        speech: "If you feel peaceful, drop an Om in the comments.",
      },
      {
        comment: "⭐ Do you apply this in daily life? Comment 'Yes'!",
        speech: "Comment Yes if you apply this in daily life.",
      },
      {
        comment: "📖 Follow & comment for daily Gita wisdom!",
        speech: "Follow and comment for daily Bhagavad Gita wisdom.",
      },
      {
        comment: "🙏 Trust Lord Krishna? Comment 'Jai Shri Hari'!",
        speech: "If you trust Lord Krishna, comment Jai Shri Hari.",
      },
      {
        comment: "🌼 Which Gita verse is your favorite? Comment!",
        speech: "Tell us your favorite Gita verse in the comments.",
      },
      {
        comment: "🤝 Share this timeless wisdom with your family!",
        speech: "Share this timeless wisdom with your family and friends.",
      },
      {
        comment: "💫 Touched your heart? Drop a ❤️ below!",
        speech: "If this touched your heart, drop a heart in the comments.",
      },
    ],
  };

  const list = ctas[lang] || ctas.gu;
  return list[idxSeed % list.length];
}

/**
 * Synthesize a soft devotional Tanpura / Om ambient pad + gentle temple chimes
 * Zero external audio files needed; keeps voiceover 100% clear.
 */
function createDevotionalBgmBuffer(audioCtx, durationSec, chimeTimes = []) {
  const rate = audioCtx.sampleRate || 44100;
  const totalSamples = Math.max(1, Math.floor(rate * durationSec));
  const buf = audioCtx.createBuffer(1, totalSamples, rate);
  const data = buf.getChannelData(0);

  // Soft Sa-Pa-Sa harmonic frequencies (C3, G3, C4)
  const f1 = 130.81;
  const f2 = 196.0;
  const f3 = 261.63;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / rate;
    const fadeIn = Math.min(1, t / 0.8);
    const fadeOut = Math.min(1, Math.max(0, (durationSec - t) / 1.2));
    const breath = 0.78 + 0.22 * Math.sin(2 * Math.PI * 0.18 * t);

    const drone =
      0.50 * Math.sin(2 * Math.PI * f1 * t) +
      0.30 * Math.sin(2 * Math.PI * f2 * t) +
      0.20 * Math.sin(2 * Math.PI * f3 * t);

    data[i] = drone * 0.048 * fadeIn * fadeOut * breath;
  }

  // Add gentle temple chime at scene transitions
  chimeTimes.forEach((ct) => {
    if (typeof ct !== "number" || ct < 0 || ct >= durationSec) return;
    const startIdx = Math.floor(ct * rate);
    const chimeLen = Math.min(totalSamples - startIdx, Math.floor(rate * 1.4));
    for (let j = 0; j < chimeLen; j++) {
      const dt = j / rate;
      const env = Math.exp(-dt * 3.4) * Math.min(1, dt / 0.015);
      const bell =
        0.65 * Math.sin(2 * Math.PI * 523.25 * dt) +
        0.35 * Math.sin(2 * Math.PI * 1046.5 * dt);
      data[startIdx + j] = Math.max(-0.95, Math.min(0.95, data[startIdx + j] + bell * env * 0.065));
    }
  });

  return buf;
}

/**
 * Clean text into word tokens for audio speech synchronization
 */
function tokenizeCleanWords(text) {
  if (!text) return [];
  return text
    .replace(/[•\-\*\:\|।॥,;"'()\[\]{}]/g, " ")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

/**
 * Smart Word Wrap & Line Breakdown Helper with Teleprompter Metrics
 */
function wrapContentLines(ctx, text, maxWidth) {
  if (!text) return { lines: [], totalWords: 0 };

  const rawParagraphs = text.split("\n").filter((p) => p.trim().length > 0);
  const formattedLines = [];
  let globalWordCount = 0;

  rawParagraphs.forEach((paragraph) => {
    const isBullet = paragraph.startsWith("• ");
    const cleanPara = isBullet ? paragraph.slice(2).trim() : paragraph.trim();
    const words = cleanPara.split(/\s+/).filter(Boolean);

    let currentLineWords = [];
    let currentLineText = "";

    words.forEach((word) => {
      const testText = currentLineText ? `${currentLineText} ${word}` : word;
      const metrics = ctx.measureText(testText);
      const effectiveMax = isBullet && currentLineWords.length > 0 ? maxWidth - 24 : maxWidth;

      if (metrics.width <= effectiveMax) {
        currentLineWords.push(word);
        currentLineText = testText;
      } else {
        if (currentLineWords.length > 0) {
          formattedLines.push({
            text: currentLineText,
            isBulletStart: isBullet && currentLineWords[0] === words[0],
            words: currentLineWords,
            startWordIdx: globalWordCount,
            endWordIdx: globalWordCount + currentLineWords.length - 1,
          });
          globalWordCount += currentLineWords.length;
        }
        currentLineWords = [word];
        currentLineText = word;
      }
    });

    if (currentLineWords.length > 0) {
      formattedLines.push({
        text: currentLineText,
        isBulletStart: isBullet,
        words: currentLineWords,
        startWordIdx: globalWordCount,
        endWordIdx: globalWordCount + currentLineWords.length - 1,
      });
      globalWordCount += currentLineWords.length;
    }
  });

  return { lines: formattedLines, totalWords: globalWordCount };
}

/**
 * Break Gita Life Message into sequential pedagogical sections:
 * Point 1 -> Point 2 -> Example (Each rendered in its own dedicated card with large 23px font)
 */
export function parseMessageSections(rawHtml, lang = "gu") {
  if (!rawHtml) return [];
  const raw = String(rawHtml);

  const gujaratiNums = ["૧", "૨", "૩", "૪", "૫"];
  const hindiNums = ["१", "२", "३", "४", "५"];

  const getBadge = (idx, isExample) => {
    if (lang === "en") {
      if (isExample) return "💡 Real-Life Example";
      return idx === 0 ? "✨ 1. Life Wisdom" : `🎯 ${idx + 1}. Practical Action`;
    }
    if (lang === "hi") {
      if (isExample) return "💡 वास्तविक उदाहरण";
      return idx === 0 ? "✨ १. जीवन बोध" : `🎯 ${hindiNums[idx] || (idx + 1)}. व्यावहारिक आचरण`;
    }
    // Gujarati
    if (isExample) return "💡 વાસ્તવિક ઉદાહરણ";
    return idx === 0 ? "✨ ૧. જીવન બોધ" : `🎯 ${gujaratiNums[idx] || (idx + 1)}. વ્યવહારિક આચરણ`;
  };

  const sanitize = (t) => {
    return cleanHtmlText(t)
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/\s*[:：]\s*/g, ", ")
      .replace(/\s*([,।\.!?])\s*([,।\.!?])+/g, "$1")
      .replace(/\s+/g, " ")
      .trim();
  };

  // 1. Try <li> tags
  const liMatches = raw.match(/<li[^>]*>([\s\S]*?)<\/li>/gi);
  if (liMatches && liMatches.length >= 2) {
    return liMatches
      .map((li, idx) => {
        const text = sanitize(li);
        const isExample = /ઉદાહરણ|उदाहरण|example/i.test(text.slice(0, 35));
        return {
          index: idx + 1,
          isExample,
          badge: getBadge(idx, isExample),
          text,
        };
      })
      .filter((s) => s.text.length > 5);
  }

  // 2. Paragraphs / double newlines fallback
  const paras = raw
    .replace(/<br\s*[\/]?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6])>/gi, "\n\n")
    .split(/\n\s*\n/)
    .map((p) => sanitize(p))
    .filter((p) => p.length > 10);

  if (paras.length >= 2) {
    return paras.map((text, idx) => {
      const isExample = /ઉદાહરણ|उदाहरण|example/i.test(text.slice(0, 35));
      return {
        index: idx + 1,
        isExample,
        badge: getBadge(idx, isExample),
        text,
      };
    });
  }

  // Single block fallback
  const singleText = sanitize(raw);
  const isExample = /ઉદાહરણ|उदाहरण|example/i.test(singleText.slice(0, 35));
  return [
    {
      index: 1,
      isExample,
      badge: isExample
        ? getBadge(0, true)
        : lang === "en"
        ? "✨ Gita Message"
        : lang === "hi"
        ? "✨ गीता संदेश"
        : "✨ દિવ્ય ગીતા સંદેશ",
      text: singleText,
    },
  ];
}

/**
 * Floating Particle System for Celestial Golden Sparkles
 */
class ParticleSystem {
  constructor(count, width, height) {
    this.width = width;
    this.height = height;
    this.particles = Array.from({ length: count }, () => this.createParticle());
  }

  createParticle() {
    return {
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      radius: Math.random() * 2.2 + 0.8,
      speedY: -(Math.random() * 0.6 + 0.25),
      speedX: (Math.random() - 0.5) * 0.4,
      alpha: Math.random() * 0.7 + 0.2,
      pulse: Math.random() * Math.PI * 2,
    };
  }

  update() {
    this.particles.forEach((p) => {
      p.y += p.speedY;
      p.x += p.speedX;
      p.pulse += 0.04;
      if (p.y < -10) {
        p.y = this.height + 10;
        p.x = Math.random() * this.width;
      }
    });
  }

  draw(ctx) {
    ctx.save();
    this.particles.forEach((p) => {
      const a = p.alpha * (0.6 + 0.4 * Math.sin(p.pulse));
      ctx.fillStyle = `rgba(251, 191, 36, ${a})`;
      ctx.shadowColor = "#f59e0b";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }
}

/**
 * MAIN SHLOKA VIDEO RENDERER
 */
export async function createShlokVideoRenderer({
  shlok,
  lang = "gu",
  width = 720,
  height = 1280, // 9:16 Vertical format
  onProgress = () => {},
}) {
  onProgress({ stage: "init", percent: 5, message: "ઓડિયો અને 9:16 દ્રશ્યો લોડ થઈ રહ્યા છે..." });

  const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
  const audioCtx = new AudioCtxClass();

  const chNum = shlok.chapterNumber;
  const sNum = shlok.shlokNumber;

  // 1. Intelligent Multi-Shot 9:16 Scene Detection (Using live Cloudinary CDN pool when available)
  const cloudPool = await fetchCloudScenes();
  const scenes = detectShlokScenes(shlok, cloudPool);

  // 2. Preload EXACTLY 10 unique video images (+ logo)
  onProgress({ stage: "images", percent: 15, message: "9:16 મલ્ટી-શોટ સિનેમેટિક આર્ટવર્ક લોડ થઈ રહ્યું છે..." });
  const uniqueSrcs = [
    ...new Set([
      ...(scenes.video10Shots || scenes.scene1Shots),
      SCENE_IMAGES.logo,
    ]),
  ].filter(Boolean);

  const loadedResults = await Promise.all(uniqueSrcs.map(preloadImage));
  const imageMap = {};
  loadedResults.forEach(({ src, img }) => {
    imageMap[src] = img;
  });

  const imgScene1Shots = (scenes.scene1Shots || []).map((src) => imageMap[src]).filter(Boolean);
  const imgScene2Shots = (scenes.scene2Shots || []).map((src) => imageMap[src]).filter(Boolean);
  const imgScene3Shots = (scenes.scene3Shots || []).map((src) => imageMap[src]).filter(Boolean);
  const imgLogo = imageMap[SCENE_IMAGES.logo];

  // Up to 15 distinct images for this video (repeats in loop after 15 images)
  const allVideoShots = (scenes.video10Shots || [...imgScene1Shots, ...imgScene2Shots, ...imgScene3Shots])
    .map((src) => (typeof src === "string" ? imageMap[src] : src))
    .filter(Boolean)
    .slice(0, 15);

  const viralHook = getShlokViralHook(shlok, lang, chNum, sNum);
  const outroCta = getVariedOutroCTA(lang, chNum, sNum);

  const websiteMessagePromptByLang = {
    gu: "આ શ્લોકનો સંદેશ સમજવા માટે આજે જ અમારી બાયોમાં આપેલી વેબસાઇટની મુલાકાત લો.",
    hi: "इस श्लोक का संदेश समझने के लिए आज ही हमारे बायो में दी गई वेबसाइट पर जाएं.",
    en: "To understand the life message of this shloka, visit our website from the link in bio today.",
  };
  const websiteMessageBadgeByLang = {
    gu: "દિવ્ય ગીતા સંદેશ",
    hi: "दिव्य गीता संदेश",
    en: "Gita Life Message",
  };
  const websiteMessagePrompt =
    websiteMessagePromptByLang[lang] || websiteMessagePromptByLang.gu;

  const outroSaveShareVoiceByLang = {
    gu: "આ વિડીયો સેવ અને મિત્રો સાથે શેર જરૂર કરો.",
    hi: "इस वीडियो को सेव और मित्रों के साथ शेयर जरूर करें.",
    en: "Save and share this video with your friends.",
  };

  const hookSpeechText = cleanTextForTts(`${viralHook.headline}`);
  const msgSpeechText = cleanTextForTts(websiteMessagePrompt);
  const outroSpeechText = cleanTextForTts(
    `${outroCta.speech} ${outroSaveShareVoiceByLang[lang] || outroSaveShareVoiceByLang.gu}`
  );

  // 3. Preload audio tracks (Hook -> Sanskrit Shloka -> Meaning -> Short Website Message -> CTA Outro)
  onProgress({ stage: "audio", percent: 30, message: "શ્લોક, પ્રશ્ન હુક, અર્થ અને CTA ઓડિયો તૈયાર થઈ રહ્યો છે..." });
  const [saBufRaw, trBufRaw, msgBufRaw, hookBufRaw, outroBufRaw] = await Promise.all([
    fetchAudioBuffer(audioCtx, chNum, sNum, "sanskrit", "sa"),
    fetchAudioBuffer(audioCtx, chNum, sNum, "translation", lang),
    fetchSceneAudio(audioCtx, msgSpeechText, lang, "male", "+12%").catch(() => null),
    fetchSceneAudio(audioCtx, hookSpeechText, lang, "male", "+12%").catch(() => null),
    fetchSceneAudio(audioCtx, outroSpeechText, lang, "male", "+14%").catch(() => null),
  ]);

  const saBuf = saBufRaw || createSilentBuffer(audioCtx, 6);
  const trBuf = trBufRaw || createSilentBuffer(audioCtx, 8);
  const msgBuf = msgBufRaw || createSilentBuffer(audioCtx, 4.5);
  const hookBuf = hookBufRaw || null;
  const outroBuf = outroBufRaw || null;

  // Scene timing calculation (Spoken Viral Hook -> Continuous Shloka/Translation/Message -> Spoken CTA Outro)
  const SCENE_EXIT_PAUSE = 0.08;
  const INTRO_PAD = hookBuf ? Math.max(2.4, hookBuf.duration + 0.25) : 2.6;
  const OUTRO_DURATION = outroBuf ? Math.max(3.2, outroBuf.duration + 0.35) : 3.2;

  const tIntroEnd = INTRO_PAD;
  const d1 = saBuf.duration;
  const tScene1End = tIntroEnd + d1;
  const tScene2Start = tScene1End + SCENE_EXIT_PAUSE;
  const d2 = trBuf.duration;
  const tScene2End = tScene2Start + d2;
  const tScene3Start = tScene2End + SCENE_EXIT_PAUSE;
  const d3 = msgBuf.duration;
  const tScene3End = tScene3Start + d3;
  const totalDuration = tScene3End + OUTRO_DURATION;

  const chimeTimes = [];
  for (let ct = 0.04; ct < totalDuration; ct += 3.0) {
    chimeTimes.push(ct);
  }
  const bgmBuf = createDevotionalBgmBuffer(audioCtx, totalDuration, chimeTimes);

  // 4. Extract and CLEAN texts based on selected language (Zero HTML tags!)
  const sanskritLines = getSanskritLines(shlok, sNum);
  const cleanSanskritText = sanskritLines.join(" ");

  const rawTranslation =
    lang === "hi"
      ? shlok.translationHi || shlok.translation
      : lang === "en"
      ? shlok.translationEn || shlok.translation
      : shlok.translation || "";
  const cleanTranslationText = cleanHtmlText(rawTranslation);

  // Scene 3: Short Website Visit prompt instead of full lengthy life message (keeps video short & punchy)
  const msgSections = [
    {
      badge: websiteMessageBadgeByLang[lang] || websiteMessageBadgeByLang.gu,
      text: websiteMessagePrompt,
      isExample: false,
    },
  ];
  const cleanMessageText = websiteMessagePrompt;

  const chapterName = cleanHtmlText(
    lang === "hi"
      ? shlok.chapterNameHi || shlok.chapterName
      : lang === "en"
      ? shlok.chapterNameEn || shlok.chapterName
      : shlok.chapterName || ""
  );

  const speakerName = cleanHtmlText(
    lang === "hi"
      ? shlok.speakerHi || shlok.speaker
      : lang === "en"
      ? shlok.speakerEn || shlok.speaker
      : shlok.speaker || ""
  );

  const saWords = tokenizeCleanWords(cleanSanskritText);
  const trWords = tokenizeCleanWords(cleanTranslationText);

  // Distribute word offsets across sequential message sections
  let cumulativeMsgWords = 0;
  msgSections.forEach((sec) => {
    sec.words = tokenizeCleanWords(sec.text);
    sec.startWordIdx = cumulativeMsgWords;
    cumulativeMsgWords += sec.words.length;
    sec.endWordIdx = cumulativeMsgWords;
  });
  const totalMsgWords = Math.max(1, cumulativeMsgWords);
  const msgWords = tokenizeCleanWords(cleanMessageText);

  // Pre-calculate exact acoustic duration and start/end times for each section in Scene 3
  // Acoustic weight factors in:
  // 1. Character count (reading speed in Gujarati/Hindi/English ~14.5 chars/sec at +6% rate)
  // 2. Word count
  // 3. Punctuation pauses (commas/colons ~0.28s, periods/dandas ~0.52s)
  // 4. Inter-section boundary pause (~0.45s)
  const secWeights = msgSections.map((sec) => {
    const words = sec.words.length;
    const chars = (sec.text.replace(/\s+/g, "")).length;
    const commaCount = (sec.text.match(/[,;:]/g) || []).length;
    const periodCount = (sec.text.match(/[.।!?]/g) || []).length;
    const estimatedSecs = (chars / 14.5) + (words * 0.1) + (commaCount * 0.28) + (periodCount * 0.52) + 0.45;
    return Math.max(1.5, estimatedSecs);
  });

  const totalSecWeight = secWeights.reduce((a, b) => a + b, 0);

  let cumulativeSecTime = 0;
  msgSections.forEach((sec, idx) => {
    const ratio = secWeights[idx] / totalSecWeight;
    const dur = ratio * d3;
    sec.startTime = cumulativeSecTime;
    sec.duration = dur;
    sec.endTime = cumulativeSecTime + dur;
    cumulativeSecTime += dur;
  });
  if (msgSections.length > 0) {
    msgSections[msgSections.length - 1].endTime = d3;
    msgSections[msgSections.length - 1].duration = Math.max(1, d3 - msgSections[msgSections.length - 1].startTime);
  }

  // Setup offscreen / live canvas
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // Pre-wrap text for each section with prominent 23px font (identical to Gujarati Translation!)
  ctx.font = "600 23px 'Noto Sans Gujarati', 'Mukta', sans-serif";
  const maxMsgLineWidth = width - 80 - 60; // 580px
  msgSections.forEach((sec) => {
    sec.wrappedLines = wrapContentLines(ctx, sec.text, maxMsgLineWidth).lines;
  });
  const precomputedTrLines = wrapContentLines(ctx, cleanTranslationText, width - 80 - 60).lines;

  const particles = new ParticleSystem(45, width, height);

  // UI labels per language
  const labels = {
    gu: {
      chapter: `અધ્યાય ${chNum} • ${chapterName}`,
      shlok: `શ્લોક ${sNum}`,
      shlokBadge: `॥ ${speakerName} ઉવાચ ॥`,
      transBadge: "ગુજરાતી અનુવાદ",
      msgBadge: "દિવ્ય ગીતા સંદેશ",
      step1: "૧. શ્લોક",
      step2: "૨. અર્થ",
      step3: "૩. ખાસ સંદેશ",
      outroTop: "॥ ૐ શ્રીકૃષ્ણાર્પણમસ્તુ ॥",
      outroBottom: "શ્રીમદ્ભગવદ્ગીતા • Gita Gyan",
      ctaComment: outroCta.comment,
      ctaSave: "📌 Save કરો અને મિત્રને Share કરો",
      ctaWebsiteTitle: "🌐 વધુ શ્લોક, વાર્તા અને ગીતા જ્ઞાન માટે",
      ctaWebsiteSub: "👉 અમારી વેબસાઇટની મુલાકાત લો (Link in Bio 🔗)",
    },
    hi: {
      chapter: `अध्याय ${chNum} • ${chapterName}`,
      shlok: `श्लोक ${sNum}`,
      shlokBadge: `॥ ${speakerName} उवाच ॥`,
      transBadge: "हिन्दी अनुवाद",
      msgBadge: "दिव्य गीता संदेश",
      step1: "१. श्लोक",
      step2: "२. अर्थ",
      step3: "३. खास संदेश",
      outroTop: "॥ ॐ श्रीकृष्णार्पणमस्तु ॥",
      outroBottom: "श्रीमद्भगवद्गीता • Gita Gyan",
      ctaComment: outroCta.comment,
      ctaSave: "📌 Save करें और मित्रों को Share करें",
      ctaWebsiteTitle: "🌐 अधिक श्लोक, कथा और गीता ज्ञान के लिए",
      ctaWebsiteSub: "👉 हमारी वेबसाइट पर जाएं (Link in Bio 🔗)",
    },
    en: {
      chapter: `Chapter ${chNum} • ${chapterName}`,
      shlok: `Shloka ${sNum}`,
      shlokBadge: `${speakerName} Said:`,
      transBadge: "English Translation",
      msgBadge: "Gita Life Message",
      step1: "1. Shloka",
      step2: "2. Meaning",
      step3: "3. Full Message",
      outroTop: "॥ Om Tat Sat ॥",
      outroBottom: "Bhagavad Gita • Gita Gyan",
      ctaComment: outroCta.comment,
      ctaSave: "📌 Save & Share with Friends",
      ctaWebsiteTitle: "🌐 For Full Gita Shlokas & Stories",
      ctaWebsiteSub: "👉 Visit Our Website (Link in Bio 🔗)",
    },
  }[lang] || labels.gu;

  /**
   * Draw a single 9:16 background image with Ken Burns pan & zoom
   */
  function drawSingleKenBurns(img, progress, shotIndex = 0, alpha = 1) {
    if (!img) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    const scale = 1.0 + progress * 0.08;
    let panX = 0;
    let panY = -progress * 26;

    if (shotIndex % 3 === 1) {
      panY = progress * 24;
    } else if (shotIndex % 3 === 2) {
      panX = (progress - 0.5) * 30;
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

    // Vignette gradient (keep center 100% clear & vibrant; subtle top/bottom edges for HUD legibility)
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "rgba(4, 10, 26, 0.55)");
    grad.addColorStop(0.20, "rgba(4, 10, 26, 0)");
    grad.addColorStop(0.60, "rgba(4, 10, 26, 0)");
    grad.addColorStop(0.85, "rgba(3, 7, 20, 0.65)");
    grad.addColorStop(1, "rgba(2, 5, 15, 0.90)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.restore();
  }

  /**
   * DYNAMIC 9:16 MULTI-SHOT BACKGROUND MONTAGE
   * - Every image changes every 3 seconds throughout the entire video
   * - Uses 15 distinct images per video, then repeats in a smooth loop
   * - Smooth Ken-Burns zoom + 0.45s cross-dissolve between shots
   */
  function getShotInfo(t) {
    const shotDur = 3.0;
    const idx = Math.max(0, Math.floor(t / shotDur));
    const shotStart = idx * shotDur;
    const shotElapsed = t - shotStart;
    return { idx, shotDur, shotElapsed };
  }

  function drawDynamicMultiShotBackground(t) {
    if (!allVideoShots || allVideoShots.length === 0) return;
    if (allVideoShots.length === 1) {
      const p = Math.min(1, Math.max(0, t / (totalDuration || 20)));
      drawSingleKenBurns(allVideoShots[0], p, 0, 1);
      return;
    }

    const { idx, shotDur, shotElapsed } = getShotInfo(t);
    const FADE = Math.min(0.55, shotDur * 0.15);

    const currImg = allVideoShots[idx % allVideoShots.length];

    if (idx > 0 && shotElapsed < FADE) {
      const prevInfo = getShotInfo(Math.max(0, t - shotElapsed - 0.02));
      const prevImg = allVideoShots[(idx - 1) % allVideoShots.length];
      const fadeProgress = shotElapsed / FADE;

      const prevP = Math.min(1, (prevInfo.shotDur - FADE + shotElapsed) / prevInfo.shotDur);
      drawSingleKenBurns(prevImg, prevP, idx - 1, 1 - fadeProgress);

      const currP = shotElapsed / shotDur;
      drawSingleKenBurns(currImg, currP, idx, fadeProgress);
    } else {
      const currP = Math.min(1, shotElapsed / shotDur);
      drawSingleKenBurns(currImg, currP, idx, 1);
    }

    // Subtle golden light flash on every new shot transition to keep attention
    if (idx > 0 && shotElapsed < 0.35) {
      const glowAlpha = (1 - shotElapsed / 0.35) * 0.22;
      ctx.save();
      ctx.fillStyle = `rgba(251, 191, 36, ${glowAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  /**
   * Helper to draw rounded rectangle on canvas
   */
  function roundRect(ctx, x, y, w, h, r = 16) {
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
   * Draw Decorative Golden Border & Badges
   */
  function drawDecorations(t) {
    ctx.save();

    // 1. Outer Golden Border
    ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(18, 18, width - 36, height - 36);

    // 2. Corner Ornaments (Vedic style)
    const corners = [
      [18, 18, 1, 1],
      [width - 18, 18, -1, 1],
      [18, height - 18, 1, -1],
      [width - 18, height - 18, -1, -1],
    ];
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 3;
    corners.forEach(([cx, cy, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * 28);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * 28, cy);
      ctx.stroke();

      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(cx + dx * 8, cy + dy * 8, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // 3. Top Header Pill with Bhagavad Gita Branding
    const pillW = width - 80;
    const pillH = 46;
    const pillX = 40;
    const pillY = 32;

    ctx.fillStyle = "rgba(10, 24, 60, 0.85)";
    ctx.strokeStyle = "rgba(251, 191, 36, 0.50)";
    ctx.lineWidth = 1.5;
    roundRect(ctx, pillX, pillY, pillW, pillH, 23);
    ctx.fill();
    ctx.stroke();

    // Mini Logo Icon
    if (imgLogo) {
      ctx.drawImage(imgLogo, pillX + 8, pillY + 6, 34, 34);
    }

    // Header Text
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 17px 'Noto Sans Gujarati', 'Mukta', sans-serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
    ctx.shadowBlur = 6;
    ctx.fillText(`${labels.chapter}  •  ${labels.shlok}`, width / 2 + 10, pillY + 29);

    ctx.restore();
  }

  /**
   * Bottom Audio Waveform Visualizer
   */
  function drawAudioWaveform(ctx, x, y, w, h, t) {
    ctx.save();
    const bars = 24;
    const barW = w / bars - 4;
    for (let i = 0; i < bars; i++) {
      const barH = Math.abs(Math.sin(t * 5 + i * 0.45)) * h;
      const barX = x + i * (barW + 4);
      const barY = y + (h - barH) / 2;
      ctx.fillStyle = "rgba(251, 191, 36, 0.75)";
      roundRect(ctx, barX, barY, barW, Math.max(3, barH), 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Bottom Retention Progress Bar & 3-Step Indicator
   */
  function drawRetentionHUD(t) {
    ctx.save();

    // 1. 3-Step Journey Pill (shows viewer what's coming next)
    const activeStep =
      t < tIntroEnd ? 0 : t < tScene2Start ? 1 : t < tScene3Start ? 2 : t < tScene3End ? 3 : 4;

    if (activeStep >= 1 && activeStep <= 3) {
      const steps = [labels.step1, labels.step2, labels.step3];
      const hudW = width - 100;
      const hudX = 50;
      const hudY = height - 74;

      ctx.fillStyle = "rgba(7, 17, 45, 0.78)";
      ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
      ctx.lineWidth = 1;
      roundRect(ctx, hudX, hudY, hudW, 34, 17);
      ctx.fill();
      ctx.stroke();

      const colW = hudW / 3;
      ctx.font = "bold 14px 'Noto Sans Gujarati', 'Mukta', sans-serif";
      ctx.textAlign = "center";
      steps.forEach((label, idx) => {
        const isCurrent = idx + 1 === activeStep;
        const isDone = idx + 1 < activeStep;
        ctx.fillStyle = isCurrent ? "#fbbf24" : isDone ? "#a7f3d0" : "rgba(255,255,255,0.55)";
        ctx.fillText(label, hudX + colW * idx + colW / 2, hudY + 22);
      });
    }

    // 2. Sleek Golden Progress Bar
    const prog = Math.min(1, Math.max(0, t / Math.max(1, totalDuration)));
    const barX = 40;
    const barY = height - 30;
    const barW = width - 80;
    const barH = 5;

    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    roundRect(ctx, barX, barY, barW, barH, 3);
    ctx.fill();

    if (prog > 0.005) {
      const fillW = Math.max(6, barW * prog);
      const grad = ctx.createLinearGradient(barX, 0, barX + fillW, 0);
      grad.addColorStop(0, "#f59e0b");
      grad.addColorStop(1, "#fde68a");
      ctx.fillStyle = grad;
      roundRect(ctx, barX, barY, fillW, barH, 3);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "#fbbf24";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(barX + fillW, barY + barH / 2, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Main Frame Renderer (called at any timestamp t in seconds)
   */
  function renderFrame(t) {
    ctx.clearRect(0, 0, width, height);

    // ==========================================
    // 1. DYNAMIC MULTI-SHOT 9:16 SCENE BACKGROUND
    // First 15 seconds: changes every 3s
    // After 15 seconds: changes every 5s
    // ==========================================
    drawDynamicMultiShotBackground(t);

    // Golden celestial particles
    particles.update();
    particles.draw(ctx);

    // Top header branding & golden frame
    drawDecorations(t);
    drawRetentionHUD(t);

    // ==========================================
    // 1.5. VIRAL 2.6s CURIOSITY HOOK (Stops Scroll!)
    // ==========================================
    if (t < tIntroEnd) {
      const hookProg = Math.min(1, t / 0.35);
      const fadeOut = t > tIntroEnd - 0.35 ? Math.max(0, (tIntroEnd - t) / 0.35) : 1;
      const scale = 0.88 + 0.12 * hookProg;

      ctx.save();
      ctx.globalAlpha = hookProg * fadeOut;

      // Subtle dark backdrop for instant hook legibility
      ctx.fillStyle = "rgba(4, 10, 28, 0.58)";
      ctx.fillRect(0, 0, width, height);

      ctx.translate(width / 2, height / 2 - 40);
      ctx.scale(scale, scale);

      const cardW = width - 84;
      const cardH = 310;
      ctx.fillStyle = "rgba(8, 22, 58, 0.90)";
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "rgba(251, 191, 36, 0.45)";
      ctx.shadowBlur = 24;
      roundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 26);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;

      // Hook Headline (wrapped cleanly if long)
      ctx.fillStyle = "#fbbf24";
      ctx.font = "800 32px 'Noto Sans Gujarati', 'Mukta', sans-serif";
      ctx.textAlign = "center";
      const hookLines = wrapContentLines(ctx, viralHook.headline, cardW - 48).lines;
      let hy = -55 - ((hookLines.length - 1) * 20);
      hookLines.forEach((l) => {
        ctx.fillText(l.text, 0, hy);
        hy += 44;
      });

      // Subline
      ctx.fillStyle = "#ffffff";
      ctx.font = "600 22px 'Noto Sans Gujarati', 'Mukta', sans-serif";
      const subLines = wrapContentLines(ctx, viralHook.subline, cardW - 56).lines;
      let sy = hy + 12;
      subLines.forEach((l) => {
        ctx.fillText(l.text, 0, sy);
        sy += 32;
      });

      // Pulsing Watch Till End Pill
      const pulse = 0.95 + 0.05 * Math.sin(t * 7);
      ctx.save();
      ctx.translate(0, cardH / 2 - 42);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = "rgba(251, 191, 36, 0.22)";
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 1.5;
      roundRect(ctx, -210, -20, 420, 40, 20);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fde68a";
      ctx.font = "bold 17px 'Noto Sans Gujarati', 'Mukta', sans-serif";
      ctx.fillText(viralHook.watchPrompt, 0, 6);
      ctx.restore();

      ctx.restore();
    }

    // ==========================================
    // 2. TEXT ANIMATION & SCENE TRANSITIONS
    // PURE TYPEWRITER REVEAL: WORDS APPEAR LIVE AS SPOKEN!
    // ==========================================

    // ----- SCENE 1: SHLOKA RECITATION -----
    if (t >= tIntroEnd && t < tScene2Start) {
      const elapsed1 = t - tIntroEnd;
      // Speech timing: 0.12s audio lead-in, finish typing ~0.25s before scene ends
      const progress1 = Math.min(1, Math.max(0, elapsed1 - 0.12) / Math.max(0.5, d1 - 0.25));

      let alpha1 = 1;
      let slideY1 = 0;
      if (t > tScene1End) {
        const exitProg = (t - tScene1End) / SCENE_EXIT_PAUSE;
        alpha1 = Math.max(0, 1 - exitProg);
        slideY1 = exitProg * 40;
      }

      ctx.save();
      ctx.globalAlpha = alpha1;

      // Badge: Speaker
      const badgeY = 130 + slideY1;
      ctx.fillStyle = "rgba(251, 191, 36, 0.22)";
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 1.5;
      roundRect(ctx, width / 2 - 140, badgeY, 280, 42, 21);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 19px 'Noto Sans Devanagari', 'Mukta', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(labels.shlokBadge, width / 2, badgeY + 28);

      // Glass Card for Sanskrit Verse (Translucent & Compact so background art is clearly visible)
      const cardX = 40;
      const cardY = 200 + slideY1;
      const cardW = width - 80;
      const cardH = 220;

      ctx.fillStyle = "rgba(4, 12, 34, 0.45)";
      ctx.strokeStyle = "rgba(251, 191, 36, 0.40)";
      ctx.lineWidth = 1.5;
      roundRect(ctx, cardX, cardY, cardW, cardH, 20);
      ctx.fill();
      ctx.stroke();

      // Responsive Sanskrit Verse Auto-fitting (Guaranteed to fit 100% inside the card)
      const maxLineWidthAllowed = cardW - 46;
      let finalSanskritLines = [];

      let saFontSize = 25;
      ctx.font = `bold ${saFontSize}px 'Noto Sans Devanagari', 'Yatra One', serif`;

      let maxLineW = Math.max(...sanskritLines.map((l) => ctx.measureText(l).width), 0);
      while (maxLineW > maxLineWidthAllowed && saFontSize > 18) {
        saFontSize -= 1;
        ctx.font = `bold ${saFontSize}px 'Noto Sans Devanagari', 'Yatra One', serif`;
        maxLineW = Math.max(...sanskritLines.map((l) => ctx.measureText(l).width), 0);
      }

      sanskritLines.forEach((line) => {
        if (ctx.measureText(line).width <= maxLineWidthAllowed) {
          finalSanskritLines.push(line);
        } else {
          const { lines: wrapped } = wrapContentLines(ctx, line, maxLineWidthAllowed);
          wrapped.forEach((wl) => finalSanskritLines.push(wl.text));
        }
      });

      // PURE TYPEWRITER REVEAL: Words appear as recited; future words are INVISIBLE!
      const totalSaLineWords = finalSanskritLines.reduce(
        (acc, l) => acc + l.split(/\s+/).filter(Boolean).length,
        0
      );
      const wordsCount1 = Math.min(totalSaLineWords, Math.floor(progress1 * totalSaLineWords));

      ctx.textAlign = "left";
      const lineSpacing = Math.round(saFontSize * 2.15);
      const totalTextH = (finalSanskritLines.length - 1) * lineSpacing;
      const startY = cardY + Math.max(50, (cardH - 35 - totalTextH) / 2 + 5);

      let globalWordOffset = 0;
      finalSanskritLines.forEach((line, lineIdx) => {
        const lineY = startY + lineIdx * lineSpacing;
        const lineWords = line.split(" ").filter(Boolean);
        const fullLineWidth = ctx.measureText(line).width;
        let currentX = Math.max(cardX + 22, (width - fullLineWidth) / 2);

        lineWords.forEach((word) => {
          const wordWithSpace = word + " ";
          const wordWidth = ctx.measureText(wordWithSpace).width;

          // Only render if word has been reached by audio (pure typewriter reveal, NO highlight)
          if (globalWordOffset <= wordsCount1) {
            ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
            ctx.fillText(word, currentX + 1.5, lineY + 2);
            ctx.fillStyle = "#ffffff";
            ctx.fillText(word, currentX, lineY);
          }
          // Future words: NOT drawn!

          currentX += wordWidth;
          globalWordOffset++;
        });
      });

      drawAudioWaveform(ctx, width / 2 - 120, cardY + cardH - 26, 240, 16, t);

      ctx.restore();
    }

    // ----- SCENE 2: TRANSLATION (Pure Typewriter as audio speaks) -----
    if (t >= tScene2Start && t < tScene3Start) {
      const elapsed2 = t - tScene2Start;
      // Speech timing: 0.15s audio lead-in, finish typing ~0.35s before scene ends
      const progress2 = Math.min(1, Math.max(0, elapsed2 - 0.15) / Math.max(0.5, d2 - 0.35));

      let alpha2 = 1;
      let slideY2 = 0;
      if (elapsed2 < 0.4) {
        alpha2 = elapsed2 / 0.4;
      } else if (t > tScene2End) {
        const exitProg = (t - tScene2End) / SCENE_EXIT_PAUSE;
        alpha2 = Math.max(0, 1 - exitProg);
        slideY2 = exitProg * 40;
      }

      ctx.save();
      ctx.globalAlpha = alpha2;

      // Badge: Translation
      const badgeY = 130 + slideY2;
      ctx.fillStyle = "rgba(37, 99, 235, 0.28)";
      ctx.strokeStyle = "#60a5fa";
      ctx.lineWidth = 1.5;
      roundRect(ctx, width / 2 - 140, badgeY, 280, 42, 21);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#93c5fd";
      ctx.font = "bold 18px 'Noto Sans Gujarati', 'Mukta', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`📖  ${labels.transBadge}`, width / 2, badgeY + 28);

      // Translation Glass Card (Translucent & Compact so background art is clearly visible)
      const cardX = 40;
      const cardY = 200 + slideY2;
      const cardW = width - 80;
      const cardH = 240;

      ctx.fillStyle = "rgba(4, 14, 38, 0.45)";
      ctx.strokeStyle = "rgba(96, 165, 250, 0.40)";
      ctx.lineWidth = 1.5;
      roundRect(ctx, cardX, cardY, cardW, cardH, 20);
      ctx.fill();
      ctx.stroke();

      // PURE TYPEWRITER REVEAL FOR TRANSLATION
      const wordsCount2 = Math.floor(progress2 * trWords.length);

      ctx.font = "600 23px 'Noto Sans Gujarati', 'Mukta', sans-serif";
      ctx.textAlign = "left";
      const trLines = precomputedTrLines;

      ctx.save();
      ctx.beginPath();
      roundRect(ctx, cardX + 15, cardY + 15, cardW - 30, cardH - 50, 12);
      ctx.clip();

      const lineSpacing = 40;
      const totalH = trLines.length * lineSpacing;
      const visibleH = cardH - 65;

      let scrollY = 0;
      if (totalH > visibleH) {
        let activeIdx = 0;
        for (let i = 0; i < trLines.length; i++) {
          if (wordsCount2 >= trLines[i].startWordIdx) {
            activeIdx = i;
          }
        }
        const targetScroll = activeIdx * lineSpacing - visibleH / 2 + lineSpacing / 2;
        scrollY = Math.max(0, Math.min(totalH - visibleH + 15, targetScroll));
      }

      const startY = cardY + 50 - scrollY;

      trLines.forEach((lineObj, idx) => {
        const lineY = startY + idx * lineSpacing;
        if (lineY < cardY - 20 || lineY > cardY + cardH + 20) return;

        // Skip entire line if audio has not reached it yet!
        if (lineObj.startWordIdx > wordsCount2) return;

        const fullLineWidth = ctx.measureText(lineObj.text).width;
        let currentX = (width - fullLineWidth) / 2;

        lineObj.words.forEach((word, wIdx) => {
          const globalWIdx = lineObj.startWordIdx + wIdx;
          const wordWithSpace = word + " ";
          const wordWidth = ctx.measureText(wordWithSpace).width;

          // Pure typewriter reveal: words appear as spoken in pure high-contrast white (NO yellow/green highlight)
          if (globalWIdx <= wordsCount2) {
            ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
            ctx.fillText(word, currentX + 1.5, lineY + 2);
            ctx.fillStyle = "#ffffff";
            ctx.fillText(word, currentX, lineY);
          }

          currentX += wordWidth;
        });
      });

      ctx.restore();

      drawAudioWaveform(ctx, width / 2 - 120, cardY + cardH - 26, 240, 16, t);

      ctx.restore();
    }

    // ----- SCENE 3: GITA LIFE MESSAGE (Sequential Point-by-Point Cards + Large 23px Font) -----
    if (t >= tScene3Start && t < tScene3End) {
      const elapsed3 = t - tScene3Start;

      // 1. Determine currently active section (Point 1 -> Point 2 -> Example) based on calibrated acoustic duration
      let activeSecIdx = 0;
      for (let i = 0; i < msgSections.length; i++) {
        if (elapsed3 >= msgSections[i].startTime) {
          activeSecIdx = i;
        }
      }
      const activeSec = msgSections[activeSecIdx] || msgSections[0];

      // 2. Section timing calculations
      const secStartTime = activeSec.startTime;
      const secEndTime = activeSec.endTime;
      const secDuration = Math.max(0.1, activeSec.duration);
      const secElapsed = Math.max(0, elapsed3 - secStartTime);
      const timeUntilEnd = Math.max(0, secEndTime - elapsed3);

      // 3. Smooth section transitions:
      // Fade in & slide up when entering
      // Fade out & slide up when leaving for the next point
      const FADE_DUR = 0.28;
      let secAlpha = 1;
      let secSlideY = 0;

      if (secElapsed < FADE_DUR) {
        const p = Math.max(0, secElapsed / FADE_DUR);
        secAlpha = p;
        secSlideY = (1 - p) * 16;
      } else if (timeUntilEnd < FADE_DUR && activeSecIdx < msgSections.length - 1) {
        const p = Math.max(0, timeUntilEnd / FADE_DUR);
        secAlpha = p;
        secSlideY = (1 - p) * -16;
      }

      ctx.save();
      ctx.globalAlpha = secAlpha;

      // 4. Badge: Point 1 / Point 2 / Real-Life Example
      const badgeY = 130 + secSlideY;
      const isEx = activeSec.isExample;
      ctx.fillStyle = isEx ? "rgba(16, 185, 129, 0.25)" : "rgba(245, 158, 11, 0.25)";
      ctx.strokeStyle = isEx ? "#10b981" : "#f59e0b";
      ctx.lineWidth = 1.5;
      roundRect(ctx, width / 2 - 145, badgeY, 290, 42, 21);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isEx ? "#6ee7b7" : "#fbbf24";
      ctx.font = "bold 18px 'Noto Sans Gujarati', 'Mukta', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(activeSec.badge, width / 2, badgeY + 28);

      // 5. Glass Card (Translucent & Compact 240px height so background art is visible!)
      const cardX = 40;
      const cardY = 200 + secSlideY;
      const cardW = width - 80;
      const cardH = 240;

      ctx.fillStyle = "rgba(4, 14, 38, 0.45)";
      ctx.strokeStyle = isEx ? "rgba(16, 185, 129, 0.40)" : "rgba(251, 191, 36, 0.40)";
      ctx.lineWidth = 1.5;
      roundRect(ctx, cardX, cardY, cardW, cardH, 20);
      ctx.fill();
      ctx.stroke();

      // 6. Section words typewriter paced to match speaking speed exactly!
      // - 0.15s initial speech lead-in silence before first word
      // - Finishes revealing words ~0.35s before section ends (natural pause before next point)
      const secSpeechDuration = Math.max(0.5, secDuration - 0.45);
      const secProgress = Math.min(1, Math.max(0, secElapsed - 0.15) / secSpeechDuration);
      const secWordCount = Math.floor(secProgress * (activeSec.words?.length || 1));

      ctx.font = "600 23px 'Noto Sans Gujarati', 'Mukta', sans-serif";
      ctx.textAlign = "left";
      const lineSpacing = 40;

      ctx.save();
      ctx.beginPath();
      roundRect(ctx, cardX + 15, cardY + 15, cardW - 30, cardH - 50, 12);
      ctx.clip();

      const lines = activeSec.wrappedLines || [];
      const totalH = lines.length * lineSpacing;
      const visibleH = cardH - 65;

      let scrollY = 0;
      if (totalH > visibleH) {
        let activeIdx = 0;
        for (let i = 0; i < lines.length; i++) {
          if (secWordCount >= lines[i].startWordIdx) {
            activeIdx = i;
          }
        }
        const targetScroll = activeIdx * lineSpacing - visibleH / 2 + lineSpacing / 2;
        scrollY = Math.max(0, Math.min(totalH - visibleH + 15, targetScroll));
      }

      // Vertical auto-centering:
      const verticalPad = totalH < visibleH ? Math.max(0, (visibleH - totalH) / 2) : 0;
      const startY = cardY + 50 + verticalPad - scrollY;

      lines.forEach((lineObj, idx) => {
        const lineY = startY + idx * lineSpacing;
        if (lineY < cardY - 20 || lineY > cardY + cardH + 20) return;

        // Skip entire line if audio has not reached it yet!
        if (lineObj.startWordIdx > secWordCount) return;

        const fullLineWidth = ctx.measureText(lineObj.text).width;
        let currentX = (width - fullLineWidth) / 2;

        lineObj.words.forEach((word, wIdx) => {
          const wordIndexInSec = lineObj.startWordIdx + wIdx;
          const wordWithSpace = word + " ";
          const wordWidth = ctx.measureText(wordWithSpace).width;

          // Pure typewriter reveal: words appear as spoken in pure high-contrast white (NO yellow/green highlight)
          if (wordIndexInSec <= secWordCount) {
            ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
            ctx.fillText(word, currentX + 1.5, lineY + 2);
            ctx.fillStyle = "#ffffff";
            ctx.fillText(word, currentX, lineY);
          }

          currentX += wordWidth;
        });
      });

      ctx.restore();

      // Audio waveform
      drawAudioWaveform(ctx, width / 2 - 120, cardY + cardH - 26, 240, 16, t);

      ctx.restore();
    }

    // ----- OUTRO (Final 3.2s Engagement + Website Bio CTA) -----
    if (t >= tScene3End) {
      const outElapsed = t - tScene3End;
      const outAlpha = Math.min(1, outElapsed / 0.55);

      ctx.save();
      ctx.globalAlpha = outAlpha;

      ctx.fillStyle = "rgba(4, 12, 36, 0.84)";
      ctx.fillRect(0, 0, width, height);

      const logoSize = 110;
      const logoX = width / 2 - logoSize / 2;
      const logoY = 175;

      ctx.shadowColor = "#fbbf24";
      ctx.shadowBlur = 24;
      if (imgLogo) {
        ctx.drawImage(imgLogo, logoX, logoY, logoSize, logoSize);
      }

      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 26px 'Noto Sans Devanagari', 'Mukta', sans-serif";
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
      ctx.shadowBlur = 8;
      ctx.fillText(labels.outroTop, width / 2, logoY + logoSize + 44);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 18px 'Noto Sans Gujarati', 'Mukta', sans-serif";
      ctx.fillText(labels.outroBottom, width / 2, logoY + logoSize + 78);

      // Engagement & Website Visit CTA Card
      const ctaX = 48;
      const ctaY = logoY + logoSize + 115;
      const ctaW = width - 96;
      const ctaH = 290;

      ctx.shadowBlur = 18;
      ctx.shadowColor = "rgba(251, 191, 36, 0.25)";
      ctx.fillStyle = "rgba(10, 26, 66, 0.92)";
      ctx.strokeStyle = "rgba(251, 191, 36, 0.65)";
      ctx.lineWidth = 2;
      roundRect(ctx, ctaX, ctaY, ctaW, ctaH, 22);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 22px 'Noto Sans Gujarati', 'Mukta', sans-serif";
      ctx.fillText(labels.ctaComment, width / 2, ctaY + 54);

      ctx.fillStyle = "#fde68a";
      ctx.font = "bold 21px 'Noto Sans Gujarati', 'Mukta', sans-serif";
      ctx.fillText(labels.ctaSave, width / 2, ctaY + 104);

      // Highlighted Website Bio Box
      const webY = ctaY + 142;
      ctx.fillStyle = "rgba(251, 191, 36, 0.16)";
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 1.5;
      roundRect(ctx, ctaX + 24, webY, ctaW - 48, 114, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 18px 'Noto Sans Gujarati', 'Mukta', sans-serif";
      ctx.fillText(labels.ctaWebsiteTitle, width / 2, webY + 42);

      ctx.fillStyle = "#fbbf24";
      ctx.font = "800 20px 'Noto Sans Gujarati', 'Mukta', sans-serif";
      ctx.fillText(labels.ctaWebsiteSub, width / 2, webY + 84);

      ctx.restore();
    }
  }

  onProgress({ stage: "ready", percent: 100, message: "9:16 મલ્ટી-શોટ વિડીયો તૈયાર છે!" });

  return {
    canvas,
    audioCtx,
    saBuf,
    trBuf,
    msgBuf,
    hookBuf,
    outroBuf,
    bgmBuf,
    totalDuration,
    tScene1End,
    tScene2Start,
    tScene2End,
    tScene3Start,
    tScene3End,
    tIntroEnd,
    detectedScenes: scenes,
    renderFrame,
    close: () => {
      try {
        audioCtx.close();
      } catch (e) {}
    },
  };
}

/**
 * Record and Export Shloka Canvas Video as 9:16 MP4 / WebM
 */
async function exportShlokVideoRealtimeMediaRecorder(renderer, onProgress = () => {}) {
  const {
    canvas,
    audioCtx,
    saBuf,
    trBuf,
    msgBuf,
    hookBuf,
    outroBuf,
    bgmBuf,
    totalDuration,
    tIntroEnd,
    tScene2Start,
    tScene3Start,
    tScene3End,
    renderFrame,
    close,
  } = renderer;

  onProgress({ stage: "recording", percent: 0, message: "9:16 વિડીયો રેકોર્ડિંગ શરૂ થઈ રહ્યું છે..." });

  // Ensure AudioContext is actively running before capturing stream
  try {
    if (audioCtx.state === "suspended") {
      await audioCtx.resume();
    }
  } catch (e) {
    console.warn("AudioContext resume failed:", e);
  }

  const destNode = audioCtx.createMediaStreamDestination();

  // Keep audio stream continuously active with inaudible zero-gain oscillator to prevent MediaRecorder starvation
  const silentOsc = audioCtx.createOscillator();
  const silentGain = audioCtx.createGain();
  silentGain.gain.value = 0;
  silentOsc.connect(silentGain);
  silentGain.connect(destNode);
  try {
    silentOsc.start();
  } catch (e) {
    // ignore
  }

  const startTime = audioCtx.currentTime + 0.1;

  if (bgmBuf) {
    const bgmSource = audioCtx.createBufferSource();
    bgmSource.buffer = bgmBuf;
    bgmSource.connect(destNode);
    bgmSource.start(startTime);
  }

  if (hookBuf) {
    const hookSource = audioCtx.createBufferSource();
    hookSource.buffer = hookBuf;
    hookSource.connect(destNode);
    hookSource.start(startTime + 0.05);
  }

  if (saBuf) {
    const saSource = audioCtx.createBufferSource();
    saSource.buffer = saBuf;
    saSource.connect(destNode);
    saSource.start(startTime + tIntroEnd);
  }

  if (trBuf) {
    const trSource = audioCtx.createBufferSource();
    trSource.buffer = trBuf;
    trSource.connect(destNode);
    trSource.start(startTime + tScene2Start);
  }

  if (msgBuf) {
    const msgSource = audioCtx.createBufferSource();
    msgSource.buffer = msgBuf;
    msgSource.connect(destNode);
    msgSource.start(startTime + tScene3Start);
  }

  if (outroBuf) {
    const outroSource = audioCtx.createBufferSource();
    outroSource.buffer = outroBuf;
    outroSource.connect(destNode);
    outroSource.start(startTime + tScene3End);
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
        videoBitsPerSecond: 2000000,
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
      try {
        silentOsc.stop();
      } catch (e) {}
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
      const rawBlob = new Blob(recordedChunks, {
        type: mimeType.split(";")[0] || (isMp4 ? "video/mp4" : "video/webm"),
      });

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
      recorder.start(2000);
    } catch (startErr) {
      try {
        silentOsc.stop();
      } catch (e) {}
      close();
      reject(new Error(`રેકોર્ડિંગ શરૂ કરવામાં નિષ્ફળ: ${startErr?.message || startErr?.name || startErr}`));
      return;
    }

    const startPerfTime = performance.now();
    const TARGET_FPS = 25;
    const FRAME_MS = 1000 / TARGET_FPS;
    let lastRenderPerf = 0;

    function recordLoop() {
      if (stopped || recorder.state !== "recording") return;

      const perfNow = performance.now();
      const elapsedSinceRender = perfNow - lastRenderPerf;

      if (elapsedSinceRender >= FRAME_MS) {
        lastRenderPerf = perfNow - (elapsedSinceRender % FRAME_MS);
        const now = (perfNow - startPerfTime) / 1000;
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
  });
}

/**
 * Record and Export Shloka Canvas Video as 9:16 MP4 / WebM
 */
export async function exportShlokVideoMP4({
  shlok,
  lang = "gu",
  width = 720,
  height = 1280,
  onProgress = () => {},
}) {
  const renderer = await createShlokVideoRenderer({
    shlok,
    lang,
    width,
    height,
    onProgress,
  });

  return await exportShlokVideoRealtimeMediaRecorder(renderer, onProgress);
}
