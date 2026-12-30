import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { resolveMediaUrl, isLegacyPlaceholderUrl } from "@/lib/chunkedUpload";
import {
  Play,
  Pause,
  Captions,
  FileText,
  Gauge,
  Sparkles,
  Volume2,
  CheckCircle2,
  Lock,
  AlertTriangle,
} from "lucide-react";

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

function parseYouTubeId(rawUrl) {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl, window.location.origin);
    if (u.hostname.includes("youtu.be")) {
      return u.pathname.replace("/", "").split("/")[0] || null;
    }
    if (u.hostname.includes("youtube.com")) {
      if (u.searchParams.get("v")) return u.searchParams.get("v");
      const parts = u.pathname.split("/").filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === "embed" || p === "shorts");
      if (embedIdx !== -1 && parts[embedIdx + 1]) return parts[embedIdx + 1];
    }
  } catch {
    // ignore invalid URL
  }
  return null;
}

function parseVimeoId(rawUrl) {
  if (!rawUrl) return null;
  const match = String(rawUrl).match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  return match ? match[1] : null;
}

function loadYouTubeApi() {
  if (typeof window === "undefined") return Promise.reject();
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (window.__ytApiPromise) return window.__ytApiPromise;

  window.__ytApiPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
    }
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prev === "function") prev();
      resolve(window.YT);
    };
  });
  return window.__ytApiPromise;
}

export default function VideoBlock({
  transcript,
  title,
  url,
  isCompleted = false,
  requireFullWatch = true,
  onVideoComplete,
}) {
  const [playing, setPlaying] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [speedOpen, setSpeedOpen] = useState(false);

  const [watchedComplete, setWatchedComplete] = useState(Boolean(isCompleted));
  const [watchPct, setWatchPct] = useState(isCompleted ? 100 : 0);
  const [seekWarning, setSeekWarning] = useState(false);
  const [mediaError, setMediaError] = useState("");

  const videoRef = useRef(null);
  const ytContainerRef = useRef(null);
  const ytPlayerRef = useRef(null);
  const vimeoIframeRef = useRef(null);
  const maxWatchedRef = useRef(0);
  const durationRef = useRef(0);
  const completedFiredRef = useRef(Boolean(isCompleted));
  const lastTimeUpdateRef = useRef(0);

  const normalizedUrl = useMemo(() => resolveMediaUrl(url), [url]);
  const ytId = useMemo(() => parseYouTubeId(normalizedUrl), [normalizedUrl]);
  const vimeoId = useMemo(() => parseVimeoId(normalizedUrl), [normalizedUrl]);
  const isNativeVideo = Boolean(normalizedUrl && !ytId && !vimeoId);

  useEffect(() => {
    if (isCompleted) {
      setWatchedComplete(true);
      setWatchPct(100);
      completedFiredRef.current = true;
    }
  }, [isCompleted]);

  const markVideoWatched = useCallback(() => {
    if (completedFiredRef.current) return;
    completedFiredRef.current = true;
    setWatchedComplete(true);
    setWatchPct(100);
    setPlaying(false);
    if (typeof onVideoComplete === "function") {
      onVideoComplete();
    }
  }, [onVideoComplete]);

  // Keep native <video> playback rate synced
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    if (ytPlayerRef.current && typeof ytPlayerRef.current.setPlaybackRate === "function") {
      try {
        ytPlayerRef.current.setPlaybackRate(speed);
      } catch {
        // ignore if YT player rejects unsupported rate
      }
    }
  }, [speed]);

  // YouTube IFrame Player API integration (tracks watch & blocks skip-ahead)
  useEffect(() => {
    if (!ytId || !ytContainerRef.current) return undefined;
    let cancelled = false;
    let pollTimer = null;

    loadYouTubeApi().then((YT) => {
      if (cancelled || !ytContainerRef.current) return;
      const player = new YT.Player(ytContainerRef.current, {
        videoId: ytId,
        playerVars: {
          rel: 0,
          modestbranding: 1,
          enablejsapi: 1,
        },
        events: {
          onStateChange: (event) => {
            if (event.data === YT.PlayerState.PLAYING) {
              setPlaying(true);
            } else if (event.data === YT.PlayerState.PAUSED) {
              setPlaying(false);
            } else if (event.data === YT.PlayerState.ENDED) {
              markVideoWatched();
            }
          },
          onError: () => {
            setMediaError("Unable to load YouTube video. Please check the video link.");
          },
        },
      });
      ytPlayerRef.current = player;

      pollTimer = setInterval(() => {
        if (!ytPlayerRef.current || typeof ytPlayerRef.current.getCurrentTime !== "function") return;
        const cur = Number(ytPlayerRef.current.getCurrentTime()) || 0;
        const dur = Number(ytPlayerRef.current.getDuration()) || 0;
        if (dur > 0) durationRef.current = dur;

        if (!completedFiredRef.current && requireFullWatch && cur > maxWatchedRef.current + 3) {
          ytPlayerRef.current.seekTo(maxWatchedRef.current, true);
          setSeekWarning(true);
          return;
        }
        if (cur > maxWatchedRef.current && cur - maxWatchedRef.current <= 3.5) {
          maxWatchedRef.current = cur;
        }
        if (dur > 0) {
          const pct = completedFiredRef.current ? 100 : Math.min(99, Math.round((maxWatchedRef.current / dur) * 100));
          setWatchPct(pct);
          if (!completedFiredRef.current && maxWatchedRef.current >= dur - 1.2) {
            markVideoWatched();
          }
        }
      }, 500);
    });

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      if (ytPlayerRef.current && typeof ytPlayerRef.current.destroy === "function") {
        ytPlayerRef.current.destroy();
        ytPlayerRef.current = null;
      }
    };
  }, [ytId, markVideoWatched, requireFullWatch]);

  // Vimeo postMessage listener
  useEffect(() => {
    if (!vimeoId) return undefined;
    const handleMessage = (event) => {
      if (!String(event.origin).includes("vimeo.com")) return;
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data.event === "ready" && vimeoIframeRef.current?.contentWindow) {
          vimeoIframeRef.current.contentWindow.postMessage(JSON.stringify({ method: "addEventListener", value: "timeupdate" }), "*");
          vimeoIframeRef.current.contentWindow.postMessage(JSON.stringify({ method: "addEventListener", value: "finish" }), "*");
        }
        if (data.event === "playProgress" || data.event === "timeupdate") {
          const cur = Number(data.data?.seconds) || 0;
          const dur = Number(data.data?.duration) || 0;
          if (dur > 0 && cur > maxWatchedRef.current && cur - maxWatchedRef.current <= 3) {
            maxWatchedRef.current = cur;
            setWatchPct(completedFiredRef.current ? 100 : Math.min(99, Math.round((maxWatchedRef.current / dur) * 100)));
          }
        }
        if (data.event === "finish") {
          markVideoWatched();
        }
      } catch {
        // ignore non-JSON messages
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [vimeoId, markVideoWatched]);

  // AI presenter fallback timer when no video URL was configured
  useEffect(() => {
    if (normalizedUrl || !playing || completedFiredRef.current) return undefined;
    const timer = setInterval(() => {
      setWatchPct((prev) => {
        const next = Math.min(100, prev + 20);
        if (next >= 100) {
          markVideoWatched();
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [normalizedUrl, playing, markVideoWatched]);

  // Auto-hide seek warning banner after 3 seconds
  useEffect(() => {
    if (!seekWarning) return undefined;
    const t = setTimeout(() => setSeekWarning(false), 3000);
    return () => clearTimeout(t);
  }, [seekWarning]);

  const handleTogglePlay = () => {
    if (isNativeVideo && videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
      return;
    }
    if (ytId && ytPlayerRef.current) {
      if (playing && typeof ytPlayerRef.current.pauseVideo === "function") {
        ytPlayerRef.current.pauseVideo();
      } else if (!playing && typeof ytPlayerRef.current.playVideo === "function") {
        ytPlayerRef.current.playVideo();
      }
      return;
    }
    setPlaying((p) => !p);
  };

  const handleNativeTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const cur = vid.currentTime || 0;
    const dur = vid.duration || 0;
    if (dur > 0) durationRef.current = dur;

    const delta = cur - lastTimeUpdateRef.current;
    lastTimeUpdateRef.current = cur;

    // Only credit watched time during contiguous forward playback (allow up to 2.5s tick delta for 2x speed)
    if (!vid.seeking && delta >= 0 && delta <= 2.5 && cur > maxWatchedRef.current) {
      maxWatchedRef.current = cur;
    }

    if (dur > 0) {
      const pct = completedFiredRef.current
        ? 100
        : Math.min(99, Math.round((maxWatchedRef.current / dur) * 100));
      setWatchPct(pct);
    }
  };

  const handleNativeSeeking = () => {
    const vid = videoRef.current;
    if (!vid || completedFiredRef.current || !requireFullWatch) return;
    if (vid.currentTime > maxWatchedRef.current + 1.5) {
      vid.currentTime = maxWatchedRef.current;
      setSeekWarning(true);
    }
  };

  const handleNativeEnded = () => {
    const vid = videoRef.current;
    const dur = vid?.duration || durationRef.current || 0;
    if (!requireFullWatch || dur === 0 || maxWatchedRef.current >= dur - 2.5) {
      markVideoWatched();
    } else if (vid) {
      vid.currentTime = maxWatchedRef.current;
      setSeekWarning(true);
    }
  };

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 bg-white shadow-sm">
      {/* Video Surface */}
      <div className="relative flex items-center justify-center bg-slate-950 min-h-[180px] sm:min-h-[300px]">
        {mediaError ? (
          <div className="p-8 text-center max-w-md">
            <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto mb-3" />
            <p className="text-white font-semibold text-sm mb-1">Video Could Not Be Loaded</p>
            <p className="text-slate-400 text-xs">{mediaError}</p>
          </div>
        ) : ytId ? (
          <div className="w-full aspect-video bg-black">
            <div ref={ytContainerRef} className="w-full h-full" />
          </div>
        ) : vimeoId ? (
          <div className="w-full aspect-video bg-black">
            <iframe
              ref={vimeoIframeRef}
              src={`https://player.vimeo.com/video/${vimeoId}?api=1`}
              title={title}
              className="w-full h-full"
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : isNativeVideo ? (
          <video
            ref={videoRef}
            src={normalizedUrl}
            className="w-full max-h-[440px] bg-black object-contain"
            controls
            controlsList="nodownload"
            playsInline
            preload="metadata"
            onPlay={() => {
              setPlaying(true);
              if (videoRef.current) videoRef.current.playbackRate = speed;
            }}
            onPause={() => setPlaying(false)}
            onLoadedMetadata={() => {
              if (videoRef.current && isFinite(videoRef.current.duration)) {
                durationRef.current = videoRef.current.duration;
                videoRef.current.playbackRate = speed;
              }
            }}
            onTimeUpdate={handleNativeTimeUpdate}
            onSeeking={handleNativeSeeking}
            onEnded={handleNativeEnded}
            onError={() => {
              if (isLegacyPlaceholderUrl(normalizedUrl)) {
                setMediaError(
                  "This video file URL is an un-uploaded placeholder. Please re-upload the video in Course Builder."
                );
              } else {
                setMediaError(
                  "Unable to play this video source. Please check that the video file exists or try another format (MP4/WebM)."
                );
              }
            }}
          />
        ) : (
          <>
            <div className="text-center p-8">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center mx-auto mb-3 shadow-2xl shadow-blue-900/40">
                <Sparkles size={28} className="text-white" />
              </div>
              <p className="text-white font-heading font-bold">AI Safeguarding Trainer</p>
              <p className="text-blue-300 text-xs mt-0.5">{title}</p>
              <button
                onClick={handleTogglePlay}
                className="mt-4 w-12 h-12 rounded-full bg-white/15 backdrop-blur border border-white/20 flex items-center justify-center hover:bg-white/25 transition mx-auto"
              >
                {playing ? <Pause size={20} className="text-white" /> : <Play size={20} className="text-white ml-0.5" />}
              </button>
            </div>
            {showCaptions && playing && transcript && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 max-w-xl px-4 py-2 bg-black/70 rounded-lg text-white text-sm text-center leading-snug">
                {transcript.slice(0, 120)}…
              </div>
            )}
          </>
        )}

        {seekWarning && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-amber-500 text-slate-950 text-xs font-bold px-3.5 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 whitespace-nowrap">
            <Lock size={12} /> Please watch the full video before skipping ahead.
          </div>
        )}
      </div>

      {/* Watch Progress Bar */}
      {requireFullWatch && (
        <div className="bg-slate-800 px-4 py-2 flex items-center justify-between gap-3 border-t border-slate-700/60">
          <div className="flex items-center gap-2 text-xs font-medium">
            {watchedComplete ? (
              <span className="text-emerald-400 flex items-center gap-1.5 font-semibold">
                <CheckCircle2 size={14} /> Full video watched — next step unlocked
              </span>
            ) : (
              <span className="text-amber-300 flex items-center gap-1.5">
                <Lock size={13} /> Watch the full video to proceed to the next step
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 min-w-[140px]">
            <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  watchedComplete ? "bg-emerald-500" : "bg-blue-500"
                }`}
                style={{ width: `${watchPct}%` }}
              />
            </div>
            <span className="text-[11px] font-bold text-slate-300 w-9 text-right">{watchPct}%</span>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="bg-slate-900 px-4 py-2.5 flex items-center gap-2.5 flex-wrap">
        <button
          onClick={handleTogglePlay}
          disabled={Boolean(mediaError)}
          className="w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-500 disabled:opacity-40 flex items-center justify-center text-white transition-colors"
        >
          {playing ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}
        </button>
        <div className="relative">
          <button
            onClick={() => setSpeedOpen(!speedOpen)}
            className="h-7 px-2.5 text-xs font-semibold text-slate-200 bg-white/10 hover:bg-white/20 rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <Gauge size={12} /> {speed}×
          </button>
          {speedOpen && (
            <div className="absolute bottom-9 left-0 bg-slate-800 rounded-lg shadow-xl py-1 z-20">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setSpeed(s);
                    setSpeedOpen(false);
                  }}
                  className={`w-full px-4 py-1.5 text-xs text-left hover:bg-slate-700 transition-colors ${
                    s === speed ? "text-blue-400" : "text-slate-200"
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          onClick={() => setShowCaptions(!showCaptions)}
          className={`h-7 px-2.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors ${
            showCaptions ? "bg-blue-600 text-white" : "bg-white/10 text-slate-300 hover:bg-white/20"
          }`}
        >
          <Captions size={12} /> Captions
        </button>
        <button
          onClick={() => setShowTranscript(!showTranscript)}
          className={`h-7 px-2.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors ${
            showTranscript ? "bg-blue-600 text-white" : "bg-white/10 text-slate-300 hover:bg-white/20"
          }`}
        >
          <FileText size={12} /> Transcript
        </button>
        <span className="ml-auto text-[11px] text-slate-400 flex items-center gap-1">
          <Volume2 size={12} /> {isNativeVideo || ytId || vimeoId ? "Video player" : "AI narration"}
        </span>
      </div>

      {showTranscript && transcript && (
        <div className="bg-slate-50 px-4 py-3 border-t border-slate-200">
          <p className="text-xs font-semibold text-slate-400 mb-1.5 flex items-center gap-1.5">
            <FileText size={12} /> Transcript
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">{transcript}</p>
        </div>
      )}
    </div>
  );
}
