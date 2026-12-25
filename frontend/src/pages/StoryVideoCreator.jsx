import React, { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext.jsx";
import {
  ArrowLeft,
  Video,
  Music,
  Plus,
  Trash2,
  Play,
  Pause,
  RotateCcw,
  Loader2,
  Square,
  Download,
  Sparkles,
  Upload,
  Image as ImageIcon,
  CheckCircle2,
  ChevronUp,
  ChevronDown,
  Monitor,
  Smartphone,
  Sliders,
  Eye,
  X,
  Volume2,
  FolderArchive,
  PlusCircle,
  Clock,
  Calendar,
  Check,
  AlertCircle,
  FileText,
  XCircle,
} from "lucide-react";
import {
  ASPECT_RATIOS,
  SUPPORTED_LANGUAGES,
  fetchSceneAudio,
  exportStoryVideo,
  exportStoryAudioWav,
  createStoryVideoRenderer,
} from "../utils/storyVideoEngine.js";
import {
  saveStoryDraft,
  loadStoryDraft,
  clearStoryDraft,
  saveStoryProject,
  listStoryProjects,
  getStoryProject,
  deleteStoryProject,
  deleteLocalOnlyProject,
} from "../utils/storyDraftStorage.js";
import "./StoryVideoCreator.css";

const INITIAL_SCENES = [
  {
    id: "sc_1",
    sceneTitle: "સીન ૧",
    text: "",
    imageSrc: null,
    mediaType: "image",
    audioBuffer: null,
    audioDuration: 0,
  },
  {
    id: "sc_2",
    sceneTitle: "સીન ૨",
    text: "",
    imageSrc: null,
    mediaType: "image",
    audioBuffer: null,
    audioDuration: 0,
  },
];

export default function StoryVideoCreator() {
  const { txt } = useLanguage();

  // Settings
  const [title, setTitle] = useState("");
  const [lang, setLang] = useState("gu");
  const [aspectRatio, setAspectRatio] = useState("9:16"); // "9:16" or "16:9"
  const [subtitlePos, setSubtitlePos] = useState("auto");
  const [voice, setVoice] = useState("male");
  const [videoStyle, setVideoStyle] = useState("spiritual"); // "spiritual" | "cartoon"

  // Project Library active project ID (Synchronously restored from localStorage + IndexedDB)
  const [activeProjectId, setActiveProjectId] = useState(() => {
    try {
      return localStorage.getItem("story_creator_active_project_id") || null;
    } catch (e) {
      return null;
    }
  });

  // Scenes
  const [scenes, setScenes] = useState(INITIAL_SCENES);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState("idle"); // "idle" | "saving" | "saved" | "local" | "error"
  const [titleError, setTitleError] = useState(false);
  const [previewImageModal, setPreviewImageModal] = useState(null); // { sceneId, imageSrc, sceneTitle }
  const [brokenImgIds, setBrokenImgIds] = useState({});

  const titleInputRef = useRef(null);
  const changeImageInputRef = useRef(null);

  const activeProjectIdRef = useRef(activeProjectId);
  const isAutoSavingRef = useRef(false);
  const pendingAutoSaveRef = useRef(false);
  const inFlightSavePromiseRef = useRef(null);
  const suppressAutoSaveRef = useRef(true);
  const isDirtyRef = useRef(false);
  const autoSaveTimerRef = useRef(null);
  const lastSavedSignatureRef = useRef("");

  function computeProjectSignature({ title: t, lang: l, aspectRatio: ar, subtitlePos: sp, voice: v, videoStyle: vs, scenes: scs }) {
    return JSON.stringify({
      title: String(t || ""),
      lang: String(l || "gu"),
      aspectRatio: String(ar || "9:16"),
      subtitlePos: String(sp || "bottom"),
      voice: String(v || "male"),
      videoStyle: String(vs || "spiritual"),
      scenes: (scs || []).map((s) => ({
        text: String(s.text || ""),
        imageSrc: String(s.imageSrc || ""),
        mediaType: String(s.mediaType || "image"),
        imageName: String(s.imageName || ""),
        hasBlob: Boolean(s.imageBlob),
      })),
    });
  }

  useEffect(() => {
    activeProjectIdRef.current = activeProjectId;
  }, [activeProjectId]);

  // Check if current project has actual content (text or image)
  const hasProjectContent = useMemo(() => {
    return scenes.some(
      (s) =>
        (typeof s.text === "string" && s.text.trim().length > 0) ||
        Boolean(s.imageSrc) ||
        Boolean(s.imageBlob)
    );
  }, [scenes]);

  const latestSnapshotRef = useRef({
    draftLoaded: false,
    hasProjectContent: false,
    title: "",
    lang: "gu",
    aspectRatio: "16:9",
    subtitlePos: "bottom",
    voice: "male",
    videoStyle: "spiritual",
    scenes: INITIAL_SCENES,
  });

  useEffect(() => {
    latestSnapshotRef.current = {
      draftLoaded,
      hasProjectContent,
      title,
      lang,
      aspectRatio,
      subtitlePos,
      voice,
      videoStyle,
      scenes,
    };
  }, [draftLoaded, hasProjectContent, title, lang, aspectRatio, subtitlePos, voice, videoStyle, scenes]);

  // Restore active draft from IndexedDB on page load (so refresh keeps current unsaved work, but NEVER auto-opens old projects)
  useEffect(() => {
    let isMounted = true;
    (async () => {
      const draft = await loadStoryDraft();
      if (isMounted && draft) {
        if (draft.activeProjectId) {
          activeProjectIdRef.current = draft.activeProjectId;
          setActiveProjectId(draft.activeProjectId);
          try {
            localStorage.setItem("story_creator_active_project_id", draft.activeProjectId);
          } catch (e) {}
        }
        if (draft.title !== undefined) setTitle(draft.title);
        if (draft.lang) setLang(draft.lang);
        if (draft.aspectRatio) setAspectRatio(draft.aspectRatio);
        if (draft.subtitlePos) setSubtitlePos(draft.subtitlePos);
        if (draft.videoStyle) setVideoStyle(draft.videoStyle === "cartoon" ? "cartoon" : "spiritual");
        if (draft.voice) {
          const dv = String(draft.voice).toLowerCase();
          const known = ["baby_girl", "baby_boy", "cartoon_chipmunk", "cartoon_dadi", "cartoon_dada", "cartoon_hero"];
          if (known.includes(dv)) {
            setVoice(dv);
          } else {
            setVoice(dv === "female" || dv.includes("dhwani") || dv.includes("swara") || dv.includes("neerja") ? "female" : "male");
          }
        }
        if (Array.isArray(draft.scenes) && draft.scenes.length > 0) {
          setScenes(draft.scenes);
        }
        const dv = String(draft.voice || "male").toLowerCase();
        const normV =
          dv === "baby_girl" || dv === "baby_boy"
            ? dv
            : dv === "female" || dv.includes("dhwani") || dv.includes("swara") || dv.includes("neerja")
            ? "female"
            : "male";
        lastSavedSignatureRef.current = computeProjectSignature({
          title: draft.title !== undefined ? draft.title : "",
          lang: draft.lang || "gu",
          aspectRatio: draft.aspectRatio || "9:16",
          subtitlePos: draft.subtitlePos || "bottom",
          voice: normV,
          videoStyle: draft.videoStyle === "cartoon" ? "cartoon" : "spiritual",
          scenes: Array.isArray(draft.scenes) && draft.scenes.length > 0 ? draft.scenes : INITIAL_SCENES,
        });
      }
      if (isMounted) setDraftLoaded(true);
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  // Debounced auto-save to IndexedDB + Shared Project Library (My Projects)
  useEffect(() => {
    if (!draftLoaded) return;

    const timer = setTimeout(() => {
      saveStoryDraft({
        activeProjectId: activeProjectIdRef.current,
        title,
        lang,
        aspectRatio,
        subtitlePos,
        voice,
        videoStyle,
        scenes,
      });
      try {
        if (activeProjectIdRef.current) {
          localStorage.setItem("story_creator_active_project_id", activeProjectIdRef.current);
        } else {
          localStorage.removeItem("story_creator_active_project_id");
        }
      } catch (e) {}
    }, 150);

    return () => clearTimeout(timer);
  }, [title, lang, aspectRatio, subtitlePos, voice, videoStyle, scenes, activeProjectId, draftLoaded]);

  useEffect(() => {
    if (!draftLoaded) return;

    if (suppressAutoSaveRef.current) {
      suppressAutoSaveRef.current = false;
      return;
    }

    const canAutoSave =
      hasProjectContent || Boolean(activeProjectIdRef.current && title.trim().length > 0);
    if (!canAutoSave) return;

    const currentSig = computeProjectSignature({
      title,
      lang,
      aspectRatio,
      subtitlePos,
      voice,
      videoStyle,
      scenes,
    });
    if (currentSig === lastSavedSignatureRef.current) {
      return;
    }

    isDirtyRef.current = true;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      performProjectSave({ silent: true });
    }, 1200);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [title, lang, aspectRatio, subtitlePos, voice, videoStyle, scenes, hasProjectContent, draftLoaded]);

  // Flush auto-save on accidental exit, tab switch, or navigation unmount
  useEffect(() => {
    const flushOnExit = () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      const snap = latestSnapshotRef.current;
      if (!snap.draftLoaded) return;
      const canSave =
        snap.hasProjectContent ||
        Boolean(activeProjectIdRef.current && snap.title.trim().length > 0);
      if (canSave && (isDirtyRef.current || !activeProjectIdRef.current)) {
        saveStoryDraft({
          activeProjectId: activeProjectIdRef.current,
          title: snap.title,
          lang: snap.lang,
          aspectRatio: snap.aspectRatio,
          subtitlePos: snap.subtitlePos,
          voice: snap.voice,
          scenes: snap.scenes,
        });
        performProjectSave({ silent: true });
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushOnExit();
      }
    };

    window.addEventListener("beforeunload", flushOnExit);
    window.addEventListener("pagehide", flushOnExit);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("beforeunload", flushOnExit);
      window.removeEventListener("pagehide", flushOnExit);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      flushOnExit();
    };
  }, []);

  // Audio preview per scene
  const [playingSceneId, setPlayingSceneId] = useState(null);
  const audioCtxRef = useRef(null);
  const activeSourceRef = useRef(null);

  // Modal / Progress states
  const [isExporting, setIsExporting] = useState(false);
  const [exportType, setExportType] = useState(null); // "video" | "audio"
  const [progress, setProgress] = useState({ percent: 0, message: "" });
  const [exportResult, setExportResult] = useState(null);

  // Auto Split Story Modal
  const [showAutoSplitModal, setShowAutoSplitModal] = useState(false);
  const [rawStoryText, setRawStoryText] = useState("");
  const [splitMode, setSplitMode] = useState("paragraph"); // "paragraph" or "sentence"

  // Live Canvas Preview
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const previewCanvasRef = useRef(null);
  const previewRendererRef = useRef(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const previewAnimFrameRef = useRef(null);
  const [previewCurrentTime, setPreviewCurrentTime] = useState(0);
  const [previewTotalDuration, setPreviewTotalDuration] = useState(0);
  const previewAudioSourcesRef = useRef([]);
  const previewStartTimeRef = useRef(0);

  function formatTime(sec) {
    if (typeof sec !== "number" || isNaN(sec) || sec < 0) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }

  // Project Library States (Client-side IndexedDB - ZERO Server Space)
  const [savedProjects, setSavedProjects] = useState([]);
  const [showProjectsModal, setShowProjectsModal] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [syncingProjectId, setSyncingProjectId] = useState(null);
  const isSyncingLocalRef = useRef(false);

  async function refreshProjectsList() {
    const list = await listStoryProjects();
    setSavedProjects(list);

    // Auto-sync any local-only projects to MongoDB in the background
    const localOnly = list.filter(
      (p) => p.isLocalOnly && p.id && String(p.id).startsWith("proj_")
    );
    if (localOnly.length > 0 && !isSyncingLocalRef.current) {
      isSyncingLocalRef.current = true;
      (async () => {
        try {
          let syncedCount = 0;
          for (const item of localOnly) {
            const fullProj = await getStoryProject(item.id);
            if (fullProj && Array.isArray(fullProj.scenes) && fullProj.scenes.length > 0) {
              const res = await saveStoryProject({
                id: undefined, // Create fresh in MongoDB
                oldLocalId: item.id,
                title: fullProj.title,
                lang: fullProj.lang,
                aspectRatio: fullProj.aspectRatio,
                subtitlePos: fullProj.subtitlePos,
                voice: fullProj.voice,
                scenes: fullProj.scenes,
              });
              if (res && res.success && res.syncedToCloud) {
                await deleteLocalOnlyProject(item.id);
                syncedCount++;
              }
            }
          }
          if (syncedCount > 0) {
            const updated = await listStoryProjects();
            setSavedProjects(updated);
            setToastMsg("તમામ લોકલ પ્રોજેક્ટ ક્લાઉડમાં સિન્ક થઈ ગયા છે! હવે મોબાઇલમાં પણ દેખાશે.");
          }
        } catch (syncErr) {
          console.warn("Auto-sync to cloud failed:", syncErr);
        } finally {
          isSyncingLocalRef.current = false;
        }
      })();
    }
  }

  // Load projects list on mount
  useEffect(() => {
    refreshProjectsList();
  }, []);

  // Auto clear toast notification after 4s
  useEffect(() => {
    if (toastMsg) {
      const t = setTimeout(() => setToastMsg(""), 4000);
      return () => clearTimeout(t);
    }
  }, [toastMsg]);

  // Lock body scroll whenever modal is open so preview stays locked in screen center
  const isAnyModalOpen =
    showPreviewModal || showAutoSplitModal || isExporting || showProjectsModal;
  useEffect(() => {
    if (isAnyModalOpen) {
      const original = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = original;
      };
    }
  }, [isAnyModalOpen]);

  // Auto-save Current Project to Shared Library (Synchronized across all Admins & Devices)
  async function performProjectSave({ silent = true } = {}) {
    const snap = latestSnapshotRef.current;
    const canSave =
      snap.hasProjectContent ||
      Boolean(activeProjectIdRef.current && snap.title.trim().length > 0);

    if (!canSave) {
      return { success: false, skipped: true };
    }

    if (isAutoSavingRef.current) {
      pendingAutoSaveRef.current = true;
      if (inFlightSavePromiseRef.current) {
        await inFlightSavePromiseRef.current;
      }
      return { success: true, queued: true };
    }

    const runSave = async () => {
      isAutoSavingRef.current = true;
      isDirtyRef.current = false;
      setAutoSaveStatus("saving");

      try {
        const res = await saveStoryProject({
          id: activeProjectIdRef.current,
          title: snap.title,
          lang: snap.lang,
          aspectRatio: snap.aspectRatio,
          subtitlePos: snap.subtitlePos,
          voice: snap.voice,
          videoStyle: snap.videoStyle,
          scenes: snap.scenes,
        });

        if (res && res.success) {
          lastSavedSignatureRef.current = computeProjectSignature(snap);
          if (res.id) {
            activeProjectIdRef.current = res.id;
            setActiveProjectId(res.id);
            try {
              localStorage.setItem("story_creator_active_project_id", res.id);
            } catch (e) {}
          }
          // Replace local blob: URLs with permanent Cloudinary HTTPS URLs returned by server (without marking dirty)
          if (Array.isArray(res.scenes) && res.scenes.length > 0) {
            let updatedAny = false;
            setScenes((prev) =>
              prev.map((sc, idx) => {
                const cloudUrl = res.scenes[idx]?.imageSrc;
                if (
                  cloudUrl &&
                  typeof cloudUrl === "string" &&
                  cloudUrl.startsWith("http") &&
                  sc.imageSrc !== cloudUrl &&
                  (!sc.imageSrc || sc.imageSrc.startsWith("blob:") || sc.imageSrc.startsWith("data:"))
                ) {
                  updatedAny = true;
                  return { ...sc, imageSrc: cloudUrl };
                }
                return sc;
              })
            );
            if (updatedAny) {
              const updatedSnapScenes = (snap.scenes || []).map((sc, idx) => {
                const cloudUrl = res.scenes[idx]?.imageSrc;
                if (
                  cloudUrl &&
                  typeof cloudUrl === "string" &&
                  cloudUrl.startsWith("http") &&
                  (!sc.imageSrc || sc.imageSrc.startsWith("blob:") || sc.imageSrc.startsWith("data:"))
                ) {
                  return { ...sc, imageSrc: cloudUrl };
                }
                return sc;
              });
              lastSavedSignatureRef.current = computeProjectSignature({
                ...snap,
                scenes: updatedSnapScenes,
              });
            }
          }
          setAutoSaveStatus(res.syncedToCloud ? "saved" : "local");
          refreshProjectsList();
          return res;
        } else {
          setAutoSaveStatus("error");
          if (!silent) {
            setToastMsg("પ્રોજેક્ટ સાચવવામાં ક્ષતિ આવી: " + (res?.message || "અજ્ઞાત ક્ષતિ"));
          }
          return res || { success: false };
        }
      } catch (err) {
        console.error("Auto-save project failed:", err);
        setAutoSaveStatus("error");
        if (!silent) {
          setToastMsg("પ્રોજેક્ટ સાચવવામાં ક્ષતિ આવી: " + err.message);
        }
        return { success: false, message: err.message };
      } finally {
        isAutoSavingRef.current = false;
        inFlightSavePromiseRef.current = null;
        if (pendingAutoSaveRef.current || isDirtyRef.current) {
          pendingAutoSaveRef.current = false;
          performProjectSave({ silent: true });
        }
      }
    };

    const promise = runSave();
    inFlightSavePromiseRef.current = promise;
    return promise;
  }

  // Create New Project (requires title if current project has content; auto-saves, then resets)
  async function handleNewProject() {
    stopAudioPreview();

    const hadContent =
      hasProjectContent || Boolean(activeProjectIdRef.current && title.trim().length > 0);

    if (hadContent && !title.trim()) {
      setTitleError(true);
      setToastMsg("કૃપા કરીને પહેલા 'વિડીયો / વાર્તાનું શીર્ષક' બોક્સ ભરો!");
      if (titleInputRef.current) {
        titleInputRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => titleInputRef.current?.focus(), 180);
      }
      return;
    }

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }

    if (inFlightSavePromiseRef.current) {
      await inFlightSavePromiseRef.current;
    }

    const shouldSaveBeforeReset =
      hadContent && (isDirtyRef.current || !activeProjectIdRef.current);
    if (shouldSaveBeforeReset) {
      await performProjectSave({ silent: true });
    }

    // Reset to clean, blank project without triggering an extra auto-save
    suppressAutoSaveRef.current = true;
    isDirtyRef.current = false;
    pendingAutoSaveRef.current = false;
    activeProjectIdRef.current = null;
    setActiveProjectId(null);
    try {
      localStorage.removeItem("story_creator_active_project_id");
    } catch (e) {}
    setTitle("");
    setScenes(INITIAL_SCENES);
    lastSavedSignatureRef.current = computeProjectSignature({
      title: "",
      lang,
      aspectRatio,
      subtitlePos,
      voice,
      scenes: INITIAL_SCENES,
    });
    setAutoSaveStatus("idle");
    await clearStoryDraft();
    await refreshProjectsList();
    setToastMsg(
      shouldSaveBeforeReset
        ? "ચાલુ પ્રોજેક્ટ My Projects માં ઓટો-સેવ કરીને નવો ખાલી પ્રોજેક્ટ શરૂ થયો છે."
        : "નવો ખાલી પ્રોજેક્ટ શરૂ થયો છે."
    );
  }

  // Cancel Editing loaded project: resets cleanly and empties all boxes WITHOUT saving!
  async function handleCancelEdit() {
    stopAudioPreview();
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    suppressAutoSaveRef.current = true;
    isDirtyRef.current = false;
    pendingAutoSaveRef.current = false;
    activeProjectIdRef.current = null;
    setActiveProjectId(null);
    try {
      localStorage.removeItem("story_creator_active_project_id");
    } catch (e) {}
    setTitle("");
    setScenes(INITIAL_SCENES);
    lastSavedSignatureRef.current = computeProjectSignature({
      title: "",
      lang,
      aspectRatio,
      subtitlePos,
      voice,
      scenes: INITIAL_SCENES,
    });
    setAutoSaveStatus("idle");
    await clearStoryDraft();
    await refreshProjectsList();
    setToastMsg("એડિટિંગ રદ કર્યું. તમામ બોક્સ ખાલી થઈ ગયા છે.");
  }

  // Open Projects Library
  function handleOpenProjectsLibrary() {
    setShowProjectsModal(true);
    refreshProjectsList();
  }

  // Load a Saved Project
  async function handleLoadProject(projectId) {
    const proj = await getStoryProject(projectId);
    if (proj) {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      suppressAutoSaveRef.current = true;
      isDirtyRef.current = false;
      pendingAutoSaveRef.current = false;
      activeProjectIdRef.current = proj.id;
      setActiveProjectId(proj.id);
      try {
        localStorage.setItem("story_creator_active_project_id", proj.id);
      } catch (e) {}
      setTitle(proj.title);
      setLang(proj.lang);
      setAspectRatio(proj.aspectRatio);
      setSubtitlePos(proj.subtitlePos);
      const nextStyle = proj.videoStyle === "cartoon" ? "cartoon" : "spiritual";
      setVideoStyle(nextStyle);
      const pv = String(proj.voice || "").toLowerCase();
      const knownVoices = ["baby_girl", "baby_boy", "cartoon_chipmunk", "cartoon_dadi", "cartoon_dada", "cartoon_hero"];
      const normV = knownVoices.includes(pv)
        ? pv
        : pv === "female" || pv.includes("dhwani") || pv.includes("swara") || pv.includes("neerja")
        ? "female"
        : "male";
      setVoice(normV);
      setScenes(proj.scenes);
      lastSavedSignatureRef.current = computeProjectSignature({
        title: proj.title,
        lang: proj.lang,
        aspectRatio: proj.aspectRatio,
        subtitlePos: proj.subtitlePos,
        voice: normV,
        videoStyle: nextStyle,
        scenes: proj.scenes,
      });
      setAutoSaveStatus("saved");
      setShowProjectsModal(false);
      setToastMsg(`"${proj.title}" પ્રોજેક્ટ સફળતાપૂર્વક લોડ થઈ ગયો છે!`);

      // Immediately persist to IndexedDB with activeProjectId so refresh preserves it
      saveStoryDraft({
        activeProjectId: proj.id,
        title: proj.title,
        lang: proj.lang,
        aspectRatio: proj.aspectRatio,
        subtitlePos: proj.subtitlePos,
        voice: proj.voice,
        scenes: proj.scenes,
      });
    }
  }

  // Sync a local-only project to cloud MongoDB
  async function handleSyncLocalProjectToCloud(project) {
    if (syncingProjectId) return;
    setSyncingProjectId(project.id);
    try {
      setToastMsg(`"${project.title}" ક્લાઉડમાં સિન્ક થઈ રહ્યો છે... કૃપા કરીને થોડી સેકન્ડ રાહ જુઓ.`);
      const fullProj = await getStoryProject(project.id);
      if (!fullProj) {
        alert("પ્રોજેક્ટ ડેટા લોડ થઈ શક્યો નથી.");
        setSyncingProjectId(null);
        return;
      }
      const res = await saveStoryProject({
        id: fullProj.id && fullProj.id.length === 24 ? fullProj.id : undefined,
        oldLocalId: project.id,
        title: fullProj.title,
        lang: fullProj.lang,
        aspectRatio: fullProj.aspectRatio,
        subtitlePos: fullProj.subtitlePos,
        voice: fullProj.voice,
        scenes: fullProj.scenes,
      });

      if (res && res.success && res.syncedToCloud) {
        // 1. Explicitly remove obsolete local temporary ID from IndexedDB
        await deleteLocalOnlyProject(project.id);

        // 2. Instantly update UI state so button DISAPPEARS immediately!
        setSavedProjects((prev) =>
          prev.map((item) =>
            item.id === project.id
              ? { ...item, id: res.id, isLocalOnly: false }
              : item
          )
        );

        setToastMsg(`પ્રોજેક્ટ "${project.title}" સફળતાપૂર્વક ક્લાઉડમાં સિન્ક થઈ ગયો છે! હવે મોબાઇલમાં પણ દેખાશે.`);
        await refreshProjectsList();
      } else {
        alert("ક્લાઉડ સિન્ક કરવામાં સમસ્યા આવી: " + (res?.message || "અજ્ઞાત ક્ષતિ"));
      }
    } catch (e) {
      console.error("Sync to cloud error:", e);
      alert("ક્લાઉડ સિન્ક કરવામાં ક્ષતિ આવી: " + e.message);
    } finally {
      setSyncingProjectId(null);
    }
  }

  // Delete a Saved Project
  async function handleDeleteProject(projectId, projectTitle, e) {
    e.stopPropagation();
    if (!window.confirm(`શું તમે ખરેખર "${projectTitle}" પ્રોજેક્ટ ડિલીટ કરવા માંગો છો?`)) {
      return;
    }

    // Instantly remove from UI list so user gets zero-lag immediate feedback
    setSavedProjects((prev) =>
      prev.filter((p) => p.id !== projectId && p.title !== projectTitle)
    );

    await deleteStoryProject(projectId, projectTitle);
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
    }
    await refreshProjectsList();
    setToastMsg(`"${projectTitle}" પ્રોજેક્ટ સફળતાપૂર્વક ડિલીટ કરવામાં આવ્યો છે.`);
  }

  // Invalidate cached scene audio buffers if language or voice changes so chosen voice is always used
  useEffect(() => {
    setScenes((prev) =>
      prev.some((s) => s.audioBuffer || s.audioDuration)
        ? prev.map((s) => ({ ...s, audioBuffer: null, audioDuration: 0 }))
        : prev
    );
  }, [lang, voice]);

  // Cleanup blob URLs and AudioContext on unmount
  useEffect(() => {
    return () => {
      stopAudioPreview();
      stopPreviewAudio();
      if (previewRendererRef.current) {
        previewRendererRef.current.close();
      }
      if (previewAnimFrameRef.current) {
        cancelAnimationFrame(previewAnimFrameRef.current);
      }
      scenes.forEach((sc) => {
        if (sc.imageSrc && sc.imageSrc.startsWith("blob:")) {
          URL.revokeObjectURL(sc.imageSrc);
        }
      });
    };
  }, []);

  function stopAudioPreview() {
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.stop();
      } catch (e) {
        // ignore
      }
      activeSourceRef.current = null;
    }
    setPlayingSceneId(null);
  }

  // Handle single scene audio playback preview
  async function handlePlaySceneAudio(scene) {
    if (playingSceneId === scene.id) {
      stopAudioPreview();
      return;
    }

    stopAudioPreview();
    setPlayingSceneId(scene.id);

    try {
      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtxClass();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      let buf = scene.audioBuffer;
      if (!buf) {
        buf = await fetchSceneAudio(ctx, scene.text, lang, voice);
        // Cache in scene state
        setScenes((prev) =>
          prev.map((s) =>
            s.id === scene.id
              ? { ...s, audioBuffer: buf, audioDuration: Math.round(buf.duration * 10) / 10 }
              : s
          )
        );
      }

      const source = ctx.createBufferSource();
      source.buffer = buf;
      source.connect(ctx.destination);
      activeSourceRef.current = source;

      source.onended = () => {
        setPlayingSceneId(null);
        activeSourceRef.current = null;
      };

      source.start();
    } catch (err) {
      console.error("Audio preview failed:", err);
      alert("ઓડિયો પ્રીવ્યૂ નિષ્ફળ રહ્યો. કૃપા કરીને ફરી પ્રયાસ કરો.");
      setPlayingSceneId(null);
    }
  }

  // Handle Image or Video Upload for a Scene (videos are strictly muted automatically)
  function handleImageUpload(sceneId, file) {
    if (!file) return;

    const isVideo =
      Boolean(file.type && file.type.startsWith("video/")) ||
      /\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name || "");
    const mediaType = isVideo ? "video" : "image";

    // Create in-memory Blob URL for instant canvas display & keep file Blob for IndexedDB persistence
    const objectUrl = URL.createObjectURL(file);

    setBrokenImgIds((prev) => {
      if (!prev[sceneId]) return prev;
      const next = { ...prev };
      delete next[sceneId];
      return next;
    });

    setScenes((prev) =>
      prev.map((sc) => {
        if (sc.id === sceneId) {
          if (sc.imageSrc && sc.imageSrc.startsWith("blob:")) {
            URL.revokeObjectURL(sc.imageSrc);
          }
          return { ...sc, imageSrc: objectUrl, imageBlob: file, mediaType };
        }
        return sc;
      })
    );

    setPreviewImageModal((prev) =>
      prev && prev.sceneId === sceneId ? { ...prev, imageSrc: objectUrl, mediaType } : prev
    );

    if (isVideo) {
      setToastMsg("🔇 વિડીયો ઉમેરાયો અને આપોઆપ મ્યૂટ થઈ ગયો છે!");
    }
  }

  function handleRemoveSceneImage(sceneId) {
    setScenes((prev) =>
      prev.map((sc) => {
        if (sc.id === sceneId) {
          if (sc.imageSrc && sc.imageSrc.startsWith("blob:")) {
            URL.revokeObjectURL(sc.imageSrc);
          }
          return { ...sc, imageSrc: null, imageBlob: null, mediaType: "image" };
        }
        return sc;
      })
    );
    setPreviewImageModal(null);
  }

  async function handleDownloadSceneImage(imageSrc, sceneTitle, mediaType = "image") {
    if (!imageSrc) return;
    const isVideo = mediaType === "video" || (typeof imageSrc === "string" && imageSrc.startsWith("data:video/"));
    const safeName =
      (sceneTitle || "story_scene")
        .replace(/[^a-zA-Z0-9\u0A80-\u0AFF\u0900-\u097F_-]+/g, "_")
        .replace(/^_+|_+$/g, "") || "story_scene";
    const filename = `${safeName}_${Date.now()}.${isVideo ? "mp4" : "jpg"}`;

    try {
      if (imageSrc.startsWith("blob:") || imageSrc.startsWith("data:")) {
        const a = document.createElement("a");
        a.href = imageSrc;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setToastMsg("ફોટો ડાઉનલોડ થઈ રહ્યો છે...");
        return;
      }

      const res = await fetch(imageSrc, { mode: "cors" });
      if (res.ok) {
        const blob = await res.blob();
        const ext = blob.type?.includes("png") ? "png" : blob.type?.includes("webp") ? "webp" : "jpg";
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = `${safeName}_${Date.now()}.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
        setToastMsg("ફોટો ડાઉનલોડ થઈ ગયો છે!");
        return;
      }
    } catch (e) {
      console.warn("Direct blob download fallback:", e);
    }

    // Fallback: force Cloudinary attachment download or open in new tab
    const downloadUrl = imageSrc.includes("res.cloudinary.com") && imageSrc.includes("/upload/")
      ? imageSrc.replace("/upload/", "/upload/fl_attachment/")
      : imageSrc;
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = filename;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Scene CRUD
  function addScene() {
    const newId = `sc_${Date.now()}`;
    setScenes((prev) => [
      ...prev,
      {
        id: newId,
        sceneTitle: `સીન ${prev.length + 1}`,
        text: "",
        imageSrc: null,
        mediaType: "image",
        audioBuffer: null,
        audioDuration: 0,
      },
    ]);
  }

  function updateSceneText(sceneId, text) {
    setScenes((prev) =>
      prev.map((s) => (s.id === sceneId ? { ...s, text, audioBuffer: null } : s))
    );
  }

  function deleteScene(sceneId) {
    if (scenes.length <= 1) {
      alert("ઓછામાં ઓછો એક સીન હોવો જરૂરી છે.");
      return;
    }
    const sc = scenes.find((s) => s.id === sceneId);
    if (sc?.imageSrc && sc.imageSrc.startsWith("blob:")) {
      URL.revokeObjectURL(sc.imageSrc);
    }
    setScenes((prev) => prev.filter((s) => s.id !== sceneId));
  }

  function moveScene(index, direction) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= scenes.length) return;
    const updated = [...scenes];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIdx, 0, moved);
    setScenes(updated);
  }

  // Auto Split Story into Scenes
  function applyAutoSplit() {
    if (!rawStoryText.trim()) return;

    let parts = [];
    if (splitMode === "paragraph") {
      parts = rawStoryText
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean);
    } else {
      // Split by sentence (Hindi/Sanskrit danda । or English/Gujarati period .)
      parts = rawStoryText
        .split(/(?<=[।\.!\?])\s+/)
        .map((p) => p.trim())
        .filter(Boolean);
    }

    if (parts.length === 0) return;

    const newScenes = parts.map((partText, idx) => ({
      id: `sc_${Date.now()}_${idx}`,
      sceneTitle: `સીન ${idx + 1}`,
      text: partText,
      imageSrc: null,
      audioBuffer: null,
      audioDuration: 0,
    }));

    setScenes(newScenes);
    setShowAutoSplitModal(false);
    setRawStoryText("");
  }

  // Export Full Audio (.WAV)
  async function handleExportAudio() {
    const emptyScene = scenes.find((s) => !s.text.trim());
    if (emptyScene) {
      alert("કૃપા કરીને દરેક સીન માટે લખાણ/સ્ક્રિપ્ટ દાખલ કરો.");
      return;
    }

    setIsExporting(true);
    setExportType("audio");
    setProgress({ percent: 10, message: "ઓડિયો તૈયાર થઈ રહ્યો છે..." });

    try {
      const wavBlob = await exportStoryAudioWav({
        scenes,
        lang,
        voice,
        onProgress: (p) => setProgress(p),
      });

      const url = URL.createObjectURL(wavBlob);
      const filename = `${title.replace(/\s+/g, "_")}_audio.wav`;

      // Trigger instant download
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      setExportResult({
        type: "audio",
        url,
        filename,
        message: "ઓડિયો સફળતાપૂર્વક ડાઉનલોડ થઈ ગયો છે!",
      });
    } catch (err) {
      console.error("Audio export failed:", err);
      const rawMsg = err?.message || err?.name || (typeof err === "string" ? err : "");
      const errMsg = rawMsg && rawMsg.trim() ? rawMsg.trim() : "ઓડિયો જનરેટ કરવામાં ક્ષતિ આવી. કૃપા કરીને ફરી પ્રયાસ કરો.";
      alert(`ઓડિયો એક્સપોર્ટ નિષ્ફળ: ${errMsg}`);
      setIsExporting(false);
    }
  }

  // Export Video (.MP4 / .WEBM)
  async function handleExportVideo() {
    const emptyScene = scenes.find((s) => !s.text.trim());
    if (emptyScene) {
      alert("કૃપા કરીને દરેક સીન માટે લખાણ/સ્ક્રિપ્ટ દાખલ કરો.");
      return;
    }

    setIsExporting(true);
    setExportType("video");
    setProgress({ percent: 5, message: "વિડીયો રેન્ડરિંગ શરૂ થઈ રહ્યું છે..." });

    try {
      const result = await exportStoryVideo({
        scenes,
        aspectRatio,
        subtitlePos,
        title,
        lang,
        voice,
        videoStyle,
        logoSrc: "/icons/logo-circle.png",
        onProgress: (p) => setProgress(p),
      });

      const url = URL.createObjectURL(result.blob);
      const filename = `${title.replace(/\s+/g, "_")}_${aspectRatio.replace(":", "x")}.${result.ext}`;

      // Trigger instant download
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      setExportResult({
        type: "video",
        url,
        filename,
        message: "વિડીયો સફળતાપૂર્વક ડાઉનલોડ થઈ ગયો છે!",
      });
    } catch (err) {
      console.error("Video export failed:", err);
      const rawMsg = err?.message || err?.name || (typeof err === "string" ? err : "");
      const errMsg = rawMsg && rawMsg.trim() ? rawMsg.trim() : "બ્રાઉઝર મીડિયા એન્કોડરમાં ક્ષતિ આવી. કૃપા કરીને ફરી પ્રયાસ કરો.";
      alert(`વિડીયો એક્સપોર્ટ નિષ્ફળ: ${errMsg}`);
      setIsExporting(false);
    }
  }

  // Audio & Animation controls for Live Preview
  function stopPreviewAudio() {
    previewAudioSourcesRef.current.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch (e) {}
    });
    previewAudioSourcesRef.current = [];
  }

  function startPreviewPlayback(fromTime = 0) {
    if (!previewRendererRef.current) return;
    const { audioCtx, loadedScenes, bgmBuf, totalDuration, renderFrame } = previewRendererRef.current;

    stopPreviewAudio();

    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const sources = [];

    // Schedule soothing storytelling BGM for preview
    if (bgmBuf && fromTime < totalDuration) {
      try {
        const bgmSrc = audioCtx.createBufferSource();
        bgmSrc.buffer = bgmBuf;
        bgmSrc.connect(audioCtx.destination);
        bgmSrc.start(now, Math.max(0, fromTime));
        sources.push(bgmSrc);
      } catch (e) {
        console.warn("Preview BGM schedule warning:", e);
      }
    }

    loadedScenes.forEach((sc) => {
      if (sc.audioBuffer && fromTime < sc.endTime) {
        try {
          const src = audioCtx.createBufferSource();
          src.buffer = sc.audioBuffer;
          src.connect(audioCtx.destination);

          if (fromTime <= sc.startTime) {
            const startDelay = sc.startTime - fromTime;
            src.start(now + startDelay, 0);
          } else {
            const offset = fromTime - sc.startTime;
            src.start(now, offset);
          }
          sources.push(src);
        } catch (e) {
          console.warn("Preview audio schedule warning:", e);
        }
      }
    });

    previewAudioSourcesRef.current = sources;
    previewStartTimeRef.current = performance.now() - fromTime * 1000;
    setIsPreviewPlaying(true);

    function animLoop() {
      const elapsed = (performance.now() - previewStartTimeRef.current) / 1000;
      const clampedTime = Math.min(elapsed, totalDuration);
      setPreviewCurrentTime(clampedTime);
      renderFrame(clampedTime);

      if (elapsed < totalDuration) {
        previewAnimFrameRef.current = requestAnimationFrame(animLoop);
      } else {
        setIsPreviewPlaying(false);
        setPreviewCurrentTime(totalDuration);
        stopPreviewAudio();
      }
    }

    if (previewAnimFrameRef.current) {
      cancelAnimationFrame(previewAnimFrameRef.current);
    }
    previewAnimFrameRef.current = requestAnimationFrame(animLoop);
  }

  function pausePreviewPlayback() {
    stopPreviewAudio();
    if (previewAnimFrameRef.current) {
      cancelAnimationFrame(previewAnimFrameRef.current);
    }
    setIsPreviewPlaying(false);
  }

  function togglePreviewPlayPause() {
    if (isPreviewPlaying) {
      pausePreviewPlayback();
    } else {
      const startAt = previewCurrentTime >= previewTotalDuration - 0.2 ? 0 : previewCurrentTime;
      startPreviewPlayback(startAt);
    }
  }

  function handlePreviewReplay() {
    pausePreviewPlayback();
    setPreviewCurrentTime(0);
    startPreviewPlayback(0);
  }

  function handlePreviewSeek(e) {
    const newTime = parseFloat(e.target.value);
    setPreviewCurrentTime(newTime);
    if (previewRendererRef.current) {
      previewRendererRef.current.renderFrame(newTime);
    }
    if (isPreviewPlaying) {
      startPreviewPlayback(newTime);
    }
  }

  // Open Live Preview
  async function handleOpenPreview() {
    const emptyScene = scenes.find((s) => !s.text.trim());
    if (emptyScene) {
      alert("પ્રીવ્યૂ જોવા માટે દરેક સીનમાં લખાણ હોવું જરૂરી છે.");
      return;
    }

    setShowPreviewModal(true);
    setIsPreviewLoading(true);
    setIsPreviewPlaying(false);
    setPreviewCurrentTime(0);

    try {
      const renderer = await createStoryVideoRenderer({
        scenes,
        aspectRatio,
        subtitlePos,
        title,
        lang,
        voice,
        videoStyle,
        logoSrc: "/icons/logo-circle.png",
        onProgress: () => {},
      });

      previewRendererRef.current = renderer;
      const { canvas, audioCtx, loadedScenes, totalDuration, renderFrame } = renderer;
      setPreviewTotalDuration(totalDuration || 0);

      // Cache loaded audio buffers in state so subsequent preview and export are INSTANT!
      if (loadedScenes && Array.isArray(loadedScenes)) {
        setScenes((prev) =>
          prev.map((sc, idx) => ({
            ...sc,
            audioBuffer: loadedScenes[idx]?.audioBuffer || sc.audioBuffer,
            audioDuration: loadedScenes[idx]?.duration || sc.audioDuration,
          }))
        );
      }

      // Ensure AudioContext is active and not suspended by browser autoplay policy
      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }

      // Mount canvas into pure DOM container (which has zero React children)
      const container = previewCanvasRef.current;
      if (container) {
        container.innerHTML = "";
        canvas.style.maxWidth = "100%";
        canvas.style.maxHeight =
          aspectRatio === "9:16" ? "min(58vh, 460px)" : "min(50vh, 380px)";
        canvas.style.width = "auto";
        canvas.style.height = "auto";
        canvas.style.objectFit = "contain";
        canvas.style.display = "block";
        canvas.style.borderRadius = "12px";
        container.appendChild(canvas);
      }

      setIsPreviewLoading(false);
      // Start playback from 0
      startPreviewPlayback(0);
    } catch (err) {
      console.error("Preview failed:", err);
      alert("પ્રીવ્યૂ શરૂ કરવામાં સમસ્યા આવી: " + err.message);
      setShowPreviewModal(false);
      setIsPreviewLoading(false);
      setIsPreviewPlaying(false);
    }
  }

  function handleClosePreview() {
    stopPreviewAudio();
    if (previewRendererRef.current) {
      try {
        previewRendererRef.current.close();
      } catch (e) {}
      previewRendererRef.current = null;
    }
    if (previewAnimFrameRef.current) {
      cancelAnimationFrame(previewAnimFrameRef.current);
    }
    if (previewCanvasRef.current) {
      previewCanvasRef.current.innerHTML = "";
    }
    setShowPreviewModal(false);
    setIsPreviewPlaying(false);
    setIsPreviewLoading(false);
    setPreviewCurrentTime(0);
  }

  return (
    <div className="story-studio-page">
      <div className="story-studio-container">
        {/* Header */}
        <header className="story-studio-header">
          <div className="story-studio-header-left">
            <Link to="/admin" className="studio-back-btn">
              <ArrowLeft size={18} />
              <span>{txt("એડમિન પેનલ", "एडमिन पैनल", "Admin Panel")}</span>
            </Link>
            <div className="story-studio-title-block">
              <h1>{txt("વિડીયો સ્ટુડિયો (Story Video Studio)", "वीडियो स्टूडियो (Story Video Studio)", "Story Video Studio")}</h1>
            </div>
          </div>

          {/* New Project & Project Library Actions */}
          <div className="story-studio-header-actions">
            <div
              className={`studio-autosave-pill status-${autoSaveStatus}`}
              title="તમારું દરેક લખાણ અને ફોટો આપમેળે My Projects માં સાચવાઈ જાય છે"
            >
              {autoSaveStatus === "saving" ? (
                <>
                  <Loader2 size={16} className="spin" />
                  <span>ઓટો-સેવ થઈ રહ્યું છે...</span>
                </>
              ) : autoSaveStatus === "saved" ? (
                <>
                  <CheckCircle2 size={16} />
                  <span>ઓટો-સેવ થયેલ</span>
                </>
              ) : autoSaveStatus === "local" ? (
                <>
                  <Check size={16} />
                  <span>લોકલ ઓટો-સેવ</span>
                </>
              ) : autoSaveStatus === "error" ? (
                <>
                  <AlertCircle size={16} />
                  <span>ઓટો-સેવ એરર</span>
                </>
              ) : (
                <>
                  <Check size={16} />
                  <span>ઓટો-સેવ ચાલુ</span>
                </>
              )}
            </div>
            {activeProjectId && (
              <button
                type="button"
                className="studio-header-btn cancel-edit"
                onClick={handleCancelEdit}
                title="આ પ્રોજેક્ટનું એડિટિંગ રદ કરો અને તમામ બોક્સ ખાલી કરો"
              >
                <XCircle size={18} />
                <span>એડિટ રદ કરો</span>
              </button>
            )}
            <button
              type="button"
              className="studio-header-btn new-project"
              onClick={handleNewProject}
              title="હાલનો પ્રોજેક્ટ સાચવીને નવો પ્રોજેક્ટ શરૂ કરો"
            >
              <PlusCircle size={18} />
              <span>નવો પ્રોજેક્ટ</span>
            </button>
            <button
              type="button"
              className="studio-header-btn projects-lib"
              onClick={handleOpenProjectsLibrary}
              title="સાચવેલા બધા પ્રોજેક્ટ્સ જુઓ, એડિટ કરો કે ડિલીટ કરો"
            >
              <FolderArchive size={18} />
              <span>પ્રોજેક્ટ્સ ({savedProjects.length})</span>
            </button>
          </div>
        </header>

        {/* Toast Notification Banner */}
        {toastMsg && (
          <div className="studio-toast-banner">
            <CheckCircle2 size={18} />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Global Video Settings Card */}
        <section className="studio-settings-card">
          <div className="studio-settings-grid">
            {/* Title */}
            <div className="studio-field">
              <label>
                વિડીયો / વાર્તાનું શીર્ષક <span className="required-star">*</span>
              </label>
              <input
                ref={titleInputRef}
                type="text"
                className={`studio-input ${titleError ? "input-error" : ""}`}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (titleError && e.target.value.trim()) {
                    setTitleError(false);
                  }
                }}
                placeholder="વાર્તાનું નામ દાખલ કરો..."
              />
            </div>

            {/* Language */}
            <div className="studio-field">
              <label>ઓડિયો ભાષા (Language)</label>
              <select
                className="studio-select"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Voice Gender */}
            <div className="studio-field">
              <label>અવાજ (Voice Tone)</label>
              <select
                className="studio-select"
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
              >
                <option value="male">પુરુષ અવાજ (Male Voice - Deep & Divine)</option>
                <option value="female">સ્ત્રી અવાજ (Female Voice - Sweet & Clear)</option>
                <option value="baby_girl">નાની બાળકી (Cute Baby Girl Voice)</option>
                <option value="baby_boy">નાનો બાળક (Cute Baby Boy Voice)</option>
                <option value="cartoon_chipmunk">કાર્ટૂન મસ્તીખોર (Funny Chipmunk Cartoon)</option>
                <option value="cartoon_hero">જોશીલો કાર્ટૂન હીરો (Energetic Cartoon Hero)</option>
                <option value="cartoon_dadi">દાદીમાની વાર્તા (Warm Grandmother Storyteller)</option>
                <option value="cartoon_dada">દાદાજી / રાજા (Wise Grandpa / King Cartoon)</option>
              </select>
            </div>

            {/* Aspect Ratio Switcher */}
            <div className="studio-field">
              <label>વિડીયો સાઇઝ (Aspect Ratio)</label>
              <div className="aspect-toggle-group">
                <button
                  type="button"
                  className={`aspect-toggle-btn ${aspectRatio === "9:16" ? "active" : ""}`}
                  onClick={() => setAspectRatio("9:16")}
                >
                  <Smartphone size={16} />
                  <span>9:16 રીલ્સ</span>
                </button>
                <button
                  type="button"
                  className={`aspect-toggle-btn ${aspectRatio === "16:9" ? "active" : ""}`}
                  onClick={() => setAspectRatio("16:9")}
                >
                  <Monitor size={16} />
                  <span>16:9 યુટ્યુબ</span>
                </button>
              </div>
            </div>

            {/* Subtitle Position */}
            <div className="studio-field">
              <label>લખાણની સ્થિતિ (Subtitles)</label>
              <select
                className="studio-select"
                value={subtitlePos}
                onChange={(e) => setSubtitlePos(e.target.value)}
              >
                <option value="auto">ઓટોમેટિક (શ્રેષ્ઠ વાંચન ઝોન)</option>
                <option value="top">ઉપર (Top Card)</option>
                <option value="bottom">નીચે (Bottom Subtitle Bar)</option>
              </select>
            </div>

            {/* Video Style (Spiritual vs Kids Cartoon) */}
            <div className="studio-field">
              <label>વિડીયો સ્ટાઇલ (Theme)</label>
              <select
                className="studio-select"
                value={videoStyle}
                onChange={(e) => {
                  const next = e.target.value;
                  setVideoStyle(next);
                  if (next === "cartoon") {
                    setToastMsg("🎨 કાર્ટૂન સ્ટાઇલ ચાલુ! બાળકો માટે ક્યુટ બેબી ગર્લ/બોય વૉઇસ પણ પસંદ કરી શકો છો.");
                  }
                }}
              >
                <option value="spiritual">🕉️ આધ્યાત્મિક / રહસ્ય સ્ટાઇલ (Spiritual)</option>
                <option value="cartoon">🎨 કાર્ટૂન / બાળકોની વાર્તા (Kids Cartoon)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Quick Tools Bar */}
        <div className="studio-quick-tools">
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              className="quick-tool-btn"
              onClick={() => setShowAutoSplitModal(true)}
            >
              <Sparkles size={16} />
              <span>આખી વાર્તા ઓટો-વિભાજિત કરો (Auto-Split Story)</span>
            </button>
          </div>

          <span style={{ fontSize: "13px", color: "#94a3b8" }}>
            કુલ સીન: <strong>{scenes.length}</strong> | ફોર્મેટ: <strong>{aspectRatio}</strong>
          </span>
        </div>

        {/* Scenes List */}
        <div className="studio-scenes-list">
          {scenes.map((scene, idx) => (
            <div key={scene.id} className="scene-card">
              <div className="scene-header">
                <div className="scene-number-badge">
                  <span>સીન #{idx + 1}</span>
                </div>

                <div className="scene-actions">
                  <button
                    type="button"
                    className="scene-action-btn"
                    onClick={() => moveScene(idx, -1)}
                    disabled={idx === 0}
                    title="ઉપર ખસેડો"
                  >
                    <ChevronUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="scene-action-btn"
                    onClick={() => moveScene(idx, 1)}
                    disabled={idx === scenes.length - 1}
                    title="નીચે ખસેડો"
                  >
                    <ChevronDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="scene-action-btn danger"
                    onClick={() => deleteScene(scene.id)}
                    title="સીન ડિલીટ કરો"
                  >
                    <Trash2 size={14} />
                    <span>ડિલીટ</span>
                  </button>
                </div>
              </div>

              <div className="scene-body">
                {/* Image / Video Dropzone / Large Preview Trigger */}
                <div className="scene-image-box">
                  {scene.imageSrc && !brokenImgIds[scene.id] ? (
                    <div
                      className={`image-dropzone has-image ${aspectRatio === "16:9" ? "landscape-preview" : ""}`}
                      onClick={() =>
                        setPreviewImageModal({
                          sceneId: scene.id,
                          imageSrc: scene.imageSrc,
                          mediaType: scene.mediaType || "image",
                          sceneTitle: scene.sceneTitle || `સીન #${idx + 1}`,
                        })
                      }
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setPreviewImageModal({
                            sceneId: scene.id,
                            imageSrc: scene.imageSrc,
                            mediaType: scene.mediaType || "image",
                            sceneTitle: scene.sceneTitle || `સીન #${idx + 1}`,
                          });
                        }
                      }}
                      title="મોટું જોવા અને બદલવા માટે ક્લિક કરો"
                    >
                      {scene.mediaType === "video" ||
                      scene.imageBlob?.type?.startsWith("video/") ||
                      (typeof scene.imageSrc === "string" &&
                        (scene.imageSrc.startsWith("data:video/") ||
                          /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(scene.imageSrc))) ? (
                        <video
                          src={scene.imageSrc}
                          className="image-preview-img"
                          muted
                          autoPlay
                          loop
                          playsInline
                          onLoadedMetadata={(e) => {
                            e.currentTarget.muted = true;
                            e.currentTarget.volume = 0;
                          }}
                          onError={() =>
                            setBrokenImgIds((prev) => ({ ...prev, [scene.id]: true }))
                          }
                        />
                      ) : (
                        <img
                          src={scene.imageSrc}
                          alt={`Scene ${idx + 1}`}
                          className="image-preview-img"
                          onError={() =>
                            setBrokenImgIds((prev) => ({ ...prev, [scene.id]: true }))
                          }
                        />
                      )}
                      <div className="change-img-overlay">
                        {scene.mediaType === "video" ? "🔇 મ્યૂટ વિડીયો • બદલો" : "🔍 મોટું જુઓ / બદલો"}
                      </div>
                    </div>
                  ) : (
                    <label
                      className={`image-dropzone ${aspectRatio === "16:9" ? "landscape-preview" : ""}`}
                    >
                      <input
                        type="file"
                        accept="image/*,video/*"
                        onChange={(e) => {
                          handleImageUpload(scene.id, e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                      <div className="dropzone-placeholder">
                        <ImageIcon size={28} />
                        <span>{brokenImgIds[scene.id] ? "ફરી ફોટો/વિડીયો પસંદ કરો" : "ફોટો કે વિડીયો પસંદ કરો"}</span>
                        <small>({aspectRatio} ફિટ • વિડીયો ઓટો-મ્યૂટ)</small>
                      </div>
                    </label>
                  )}
                </div>

                {/* Script Box */}
                <div className="scene-script-box">
                  <textarea
                    className="scene-textarea"
                    value={scene.text}
                    onChange={(e) => updateSceneText(scene.id, e.target.value)}
                    placeholder="આ સીન માટે વાર્તા / સંવાદ / લખાણ અહીં દાખલ કરો..."
                  />

                  <div className="scene-audio-preview-row">
                    <button
                      type="button"
                      className="play-scene-audio-btn"
                      onClick={() => handlePlaySceneAudio(scene)}
                    >
                      {playingSceneId === scene.id ? (
                        <>
                          <Square size={14} fill="#fbbf24" />
                          <span>બંધ કરો</span>
                        </>
                      ) : (
                        <>
                          <Play size={14} fill="#fbbf24" />
                          <span>ઓડિયો સાંભળો</span>
                        </>
                      )}
                    </button>

                    {scene.audioDuration > 0 && (
                      <span className="audio-duration-tag">
                        ⏱️ {scene.audioDuration} સેકન્ડ
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Add Scene Button */}
          <button type="button" className="add-scene-btn" onClick={addScene}>
            <Plus size={20} />
            <span>➕ નવો સીન ઉમેરો (Add New Scene)</span>
          </button>
        </div>

        {/* Sticky Action Dock */}
        <div className="studio-action-dock">
          <div className="dock-info">
            <span className="dock-badge">
              {aspectRatio === "9:16" ? "📱 9:16 રીલ્સ" : "🖥️ 16:9 લેન્ડસ્કેપ"}
            </span>
          </div>

          <div className="dock-buttons">
            <button
              type="button"
              className="dock-btn audio-btn"
              onClick={handleExportAudio}
              disabled={isExporting}
            >
              <Music size={16} />
              <span>ખાલિ ઓડિયો ડાઉનલોડ (.WAV)</span>
            </button>

            <button
              type="button"
              className="dock-btn video-btn"
              onClick={handleExportVideo}
              disabled={isExporting}
            >
              <Video size={16} />
              <span>વિડીયો બનાવો અને ડાઉનલોડ કરો</span>
            </button>

            <button
              type="button"
              className="dock-btn"
              style={{ background: "rgba(255, 255, 255, 0.1)", color: "#ffffff" }}
              onClick={handleOpenPreview}
              disabled={isExporting}
            >
              <Eye size={16} />
              <span>લાઇવ પ્રીવ્યૂ</span>
            </button>
          </div>
        </div>
      </div>

      {/* Auto Split Story Modal */}
      {showAutoSplitModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="studio-modal-overlay">
            <div className="studio-modal-card">
              <div className="studio-modal-header">
                <h3>✨ આખી વાર્તા ઓટો-વિભાજિત કરો</h3>
                <button
                  type="button"
                  className="studio-modal-close-btn"
                  onClick={() => setShowAutoSplitModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <p style={{ color: "#94a3b8", fontSize: "14px", marginTop: 0 }}>
                તમારી આખી વાર્તા અહીં પેસ્ટ કરો. સિસ્ટમ આપોઆપ તેને અલગ-અલગ સીનમાં વિભાજિત કરી દેશે,
                જેથી તમારે માત્ર દરેક સીનના ચિત્રો જ મૂકવાના રહેશે!
              </p>

              <textarea
                className="scene-textarea"
                style={{ minHeight: "180px", marginBottom: "16px" }}
                value={rawStoryText}
                onChange={(e) => setRawStoryText(e.target.value)}
                placeholder="અહીં આખી વાર્તા પેસ્ટ કરો..."
              />

              <div style={{ display: "flex", gap: "16px", marginBottom: "20px" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="split"
                    checked={splitMode === "paragraph"}
                    onChange={() => setSplitMode("paragraph")}
                  />
                  <span>પેરેગ્રાફ મુજબ (દર નવી લાઇન પર નવો સીન)</span>
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="split"
                    checked={splitMode === "sentence"}
                    onChange={() => setSplitMode("sentence")}
                  />
                  <span>વાક્ય મુજબ (પૂર્ણવિરામ પર નવો સીન)</span>
                </label>
              </div>

              <button
                type="button"
                className="dock-btn video-btn"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={applyAutoSplit}
              >
                <span>સીનમાં વિભાજિત કરો</span>
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* Export Progress Modal */}
      {isExporting &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="studio-modal-overlay">
            <div className="studio-modal-card" style={{ textAlign: "center" }}>
              <h3 style={{ marginBottom: "8px" }}>
                {exportResult
                  ? "તૈયાર છે!"
                  : exportType === "video"
                  ? "🎬 વિડીયો રેન્ડરિંગ ચાલુ છે..."
                  : "🎵 ઓડિયો તૈયાર થઈ રહ્યો છે..."}
              </h3>

              {!exportResult ? (
                <>
                  <div className="studio-progress-bar-track">
                    <div
                      className="studio-progress-bar-fill"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                  <p className="studio-progress-msg">{progress.message}</p>
                  <small style={{ color: "#64748b", display: "block", marginTop: "12px" }}>
                    કૃપા કરીને આ ટેબ બંધ કરશો નહીં.
                  </small>
                </>
              ) : (
                <div style={{ marginTop: "20px" }}>
                  <CheckCircle2 size={48} color="#10b981" style={{ margin: "0 auto 14px" }} />
                  <p style={{ color: "#e2e8f0", fontSize: "15px", marginBottom: "20px" }}>
                    {exportResult.message}
                  </p>
                  <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
                    <a
                      href={exportResult.url}
                      download={exportResult.filename}
                      className="dock-btn video-btn"
                    >
                      <Download size={16} />
                      <span>ફરી ડાઉનલોડ કરો</span>
                    </a>
                    <button
                      type="button"
                      className="dock-btn"
                      style={{ background: "rgba(255, 255, 255, 0.1)", color: "#ffffff" }}
                      onClick={() => {
                        setIsExporting(false);
                        setExportResult(null);
                      }}
                    >
                      બંધ કરો
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* Live Preview Modal - Center Pinned with Zero Scroll */}
      {showPreviewModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="studio-modal-overlay">
            <div
              className={`studio-modal-card ${aspectRatio === "16:9" ? "wide-modal" : ""}`}
            >
              <div className="studio-modal-header">
                <div>
                  <h3 style={{ margin: 0 }}>લાઇવ વિડીયો પ્રીવ્યૂ ({aspectRatio})</h3>
                  <div className="preview-duration-header-badge">
                    <Clock size={13} />
                    <span>
                      કુલ લંબાઈ: <strong>{(previewTotalDuration || 0).toFixed(1)} સેકન્ડ</strong> ({formatTime(previewTotalDuration)})
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="studio-modal-close-btn"
                  onClick={handleClosePreview}
                  title="બંધ કરો"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="preview-canvas-wrap" style={{ position: "relative" }}>
                {/* Pure Canvas Mount Slot - ZERO React children */}
                <div ref={previewCanvasRef} className="preview-canvas-mount" />

                {/* Loading overlay when preparing preview */}
                {isPreviewLoading && (
                  <div className="preview-loading-overlay">
                    <Loader2 size={36} className="spin-icon" color="#fbbf24" />
                    <p style={{ margin: "10px 0 0", color: "#fef08a", fontSize: "14px", fontWeight: 600 }}>
                      વિડીયો પ્રીવ્યૂ તૈયાર થઈ રહ્યો છે...
                    </p>
                  </div>
                )}

                {/* Floating Center Play Button if paused and not loading */}
                {!isPreviewLoading && !isPreviewPlaying && (
                  <button
                    type="button"
                    className="preview-floating-play-btn"
                    onClick={togglePreviewPlayPause}
                    title={
                      (previewCurrentTime || 0) >= (previewTotalDuration || 0) - 0.2
                        ? "ફરીથી ચલાવો"
                        : "ચાલુ કરો"
                    }
                  >
                    {(previewCurrentTime || 0) >= (previewTotalDuration || 0) - 0.2 ? (
                      <RotateCcw size={32} />
                    ) : (
                      <Play size={32} style={{ marginLeft: "4px" }} />
                    )}
                  </button>
                )}
              </div>

              {/* Interactive Timeline Progress Scrubber */}
              <div className="preview-timeline-container">
                <input
                  type="range"
                  min="0"
                  max={previewTotalDuration || 1}
                  step="0.05"
                  value={previewCurrentTime || 0}
                  onChange={handlePreviewSeek}
                  disabled={isPreviewLoading}
                  className="preview-progress-slider"
                  style={{
                    backgroundSize: `${
                      previewTotalDuration > 0
                        ? ((previewCurrentTime || 0) / previewTotalDuration) * 100
                        : 0
                    }% 100%`,
                  }}
                  title="સમય આગળ-પાછળ કરો"
                />
              </div>

              {/* Playback Controls & Seconds Display Bar */}
              <div className="studio-preview-controls-bar">
                <div className="preview-controls-left">
                  <button
                    type="button"
                    className={`preview-ctrl-btn play-pause-btn ${isPreviewPlaying ? "active-playing" : ""}`}
                    onClick={togglePreviewPlayPause}
                    disabled={isPreviewLoading}
                    title={isPreviewPlaying ? "વિડીયો થોભો (Pause)" : "વિડીયો ચાલુ કરો (Play)"}
                  >
                    {isPreviewPlaying ? <Pause size={18} /> : <Play size={18} />}
                    <span>{isPreviewPlaying ? "થોભો (Pause)" : "ચાલુ કરો (Play)"}</span>
                  </button>

                  <button
                    type="button"
                    className="preview-ctrl-btn replay-btn"
                    onClick={handlePreviewReplay}
                    disabled={isPreviewLoading}
                    title="ફરીથી પહેલેથી શરૂ કરો"
                  >
                    <RotateCcw size={16} />
                    <span>ફરીથી</span>
                  </button>
                </div>

                <div className="preview-time-badge">
                  <Clock size={14} className="time-icon" />
                  <span className="current-seconds-highlight">{(previewCurrentTime || 0).toFixed(1)}s</span>
                  <span className="time-divider">/</span>
                  <span className="total-seconds-highlight">{(previewTotalDuration || 0).toFixed(1)} સેકન્ડ</span>
                  <span className="time-timestamp">
                    ({formatTime(previewCurrentTime)} / {formatTime(previewTotalDuration)})
                  </span>
                </div>
              </div>

              <div style={{ textAlign: "center", flexShrink: 0, marginTop: "10px" }}>
                <button
                  type="button"
                  className="dock-btn video-btn"
                  onClick={handleClosePreview}
                >
                  પ્રીવ્યૂ પૂર્ણ કરો
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Projects Library Modal - Zero Server Storage (Local IndexedDB) */}
      {showProjectsModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="studio-modal-overlay">
            <div className="studio-modal-card projects-modal-card">
              <div className="studio-modal-header">
                <div>
                  <h3>મારા સાચવેલા પ્રોજેક્ટ્સ (Client Library)</h3>
                  <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#94a3b8" }}>
                    બધા પ્રોજેક્ટ્સ તમારા બ્રાઉઝરમાં સુરક્ષિત સંગ્રહિત છે (વેબસાઇટ સર્વર પર 0 KB સ્પેસ)
                  </p>
                </div>
                <button
                  type="button"
                  className="studio-modal-close-btn"
                  onClick={() => setShowProjectsModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="projects-modal-body">
                {savedProjects.length === 0 ? (
                  <div className="projects-empty-state">
                    <FolderArchive size={48} className="projects-empty-icon" />
                    <h4 style={{ margin: "8px 0 4px", color: "#f8fafc" }}>
                      હજુ સુધી કોઈ પ્રોજેક્ટ સાચવેલ નથી
                    </h4>
                    <p style={{ fontSize: "13px", color: "#94a3b8", margin: 0 }}>
                      નવી વાર્તા કે સ્ક્રિપ્ટ બનાવીને "નવો પ્રોજેક્ટ" પર ક્લિક કરશો એટલે તમારો જૂનો પ્રોજેક્ટ આપોઆપ અહીં સાચવાઈ જશે!
                    </p>
                  </div>
                ) : (
                  <div className="projects-grid">
                    {savedProjects.map((p) => {
                      const isActive = activeProjectId === p.id;
                      const dateStr = p.updatedAt
                        ? new Date(p.updatedAt).toLocaleDateString("gu-IN", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "";

                      return (
                        <div
                          key={p.id}
                          className={`project-card ${isActive ? "active-project" : ""}`}
                        >
                          <div className="project-thumb-wrap">
                            {p.thumbUrl ? (
                              <img
                                src={p.thumbUrl}
                                alt={p.title}
                                className="project-thumb-img"
                              />
                            ) : (
                              <div className="project-thumb-placeholder">
                                <ImageIcon size={28} />
                                <span>ચિત્ર નથી</span>
                              </div>
                            )}
                            <div className="project-aspect-tag">{p.aspectRatio}</div>
                          </div>

                          <div className="project-card-info">
                            <h4 className="project-card-title">{p.title}</h4>
                            <div className="project-card-meta">
                              <span>{p.sceneCount} સીન</span>
                              {p.isLocalOnly ? (
                                <span className="project-badge-local" title="આ પ્રોજેક્ટ હજુ ફક્ત તમારા આ કોમ્પ્યુટર પર છે">
                                  💾 લોકલ (Sync બાકી)
                                </span>
                              ) : (
                                <span className="project-badge-cloud" title="ક્લાઉડમાં સેવ થયેલ છે - મોબાઇલ પર ઉપલબ્ધ">
                                  ☁️ ક્લાઉડ સિન્ક
                                </span>
                              )}
                              <span>{dateStr}</span>
                            </div>

                            <div className="project-card-actions">
                              <button
                                type="button"
                                className="project-btn-load"
                                onClick={() => handleLoadProject(p.id)}
                              >
                                <Play size={13} />
                                <span>{isActive ? "હાલમાં સક્રિય" : "એડિટ / લોડ કરો"}</span>
                              </button>

                              {p.isLocalOnly && (
                                <button
                                  type="button"
                                  className="project-btn-sync"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSyncLocalProjectToCloud(p);
                                  }}
                                  disabled={syncingProjectId === p.id}
                                  title="આ પ્રોજેક્ટ ક્લાઉડમાં સેવ કરો જેથી મોબાઇલ પર પણ દેખાય"
                                >
                                  {syncingProjectId === p.id ? (
                                    <>
                                      <Loader2 size={13} className="spin-icon" />
                                      <span>સિન્ક થાય છે...</span>
                                    </>
                                  ) : (
                                    <>
                                      <Upload size={13} />
                                      <span>ક્લાઉડ સિન્ક</span>
                                    </>
                                  )}
                                </button>
                              )}

                              <button
                                type="button"
                                className="project-btn-delete"
                                onClick={(e) => handleDeleteProject(p.id, p.title, e)}
                                title="પ્રોજેક્ટ ડિલીટ કરો"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div style={{ textAlign: "right", marginTop: "14px", flexShrink: 0 }}>
                <button
                  type="button"
                  className="dock-btn"
                  style={{
                    background: "rgba(255, 255, 255, 0.1)",
                    color: "#ffffff",
                    padding: "8px 20px",
                  }}
                  onClick={() => setShowProjectsModal(false)}
                >
                  બંધ કરો
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Large Scene Image Preview & Change Modal */}
      {previewImageModal &&
        createPortal(
          <div
            className="scene-image-lightbox-backdrop"
            onClick={() => setPreviewImageModal(null)}
          >
            <div
              className="scene-image-lightbox-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="scene-image-lightbox-header">
                <span>
                  {previewImageModal.mediaType === "video" ? "🎬" : "🖼️"}{" "}
                  {previewImageModal.sceneTitle || "સીન મીડિયા"}
                  {previewImageModal.mediaType === "video" ? " (🔇 મ્યૂટ વિડીયો)" : ""}
                </span>
                <button
                  type="button"
                  className="scene-image-lightbox-close"
                  onClick={() => setPreviewImageModal(null)}
                  title="બંધ કરો"
                >
                  <X size={18} />
                </button>
              </div>

              {previewImageModal.mediaType === "video" ? (
                <video
                  src={previewImageModal.imageSrc}
                  className="scene-image-lightbox-img"
                  muted
                  autoPlay
                  loop
                  playsInline
                  controls
                  onLoadedMetadata={(e) => {
                    e.currentTarget.muted = true;
                    e.currentTarget.volume = 0;
                  }}
                />
              ) : (
                <img
                  src={previewImageModal.imageSrc}
                  alt={previewImageModal.sceneTitle || "Scene Preview"}
                  className="scene-image-lightbox-img"
                />
              )}

              <input
                ref={changeImageInputRef}
                type="file"
                accept="image/*,video/*"
                style={{ display: "none" }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file && previewImageModal?.sceneId) {
                    handleImageUpload(previewImageModal.sceneId, file);
                  }
                  e.target.value = "";
                }}
              />

              <div className="scene-image-lightbox-actions">
                <button
                  type="button"
                  className="lightbox-action-btn change"
                  onClick={() => changeImageInputRef.current?.click()}
                >
                  <Upload size={16} />
                  <span>ફોટો/વિડીયો બદલો</span>
                </button>

                <button
                  type="button"
                  className="lightbox-action-btn download"
                  onClick={() =>
                    handleDownloadSceneImage(
                      previewImageModal.imageSrc,
                      previewImageModal.sceneTitle,
                      previewImageModal.mediaType
                    )
                  }
                >
                  <Download size={16} />
                  <span>ડાઉનલોડ</span>
                </button>

                <button
                  type="button"
                  className="lightbox-action-btn remove"
                  onClick={() => handleRemoveSceneImage(previewImageModal.sceneId)}
                >
                  <Trash2 size={16} />
                  <span>હટાવો</span>
                </button>

                <button
                  type="button"
                  className="lightbox-action-btn close"
                  onClick={() => setPreviewImageModal(null)}
                >
                  <span>બંધ કરો</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
