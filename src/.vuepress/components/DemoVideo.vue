<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

interface CueItem {
  start: number;
  end: number;
  text: string;
}

const props = withDefaults(
  defineProps<{
    src: string;
    vtt?: string;
    noVtt?: boolean;
    caption?: string;
    poster?: string;
    maxWidth?: string;
  }>(),
  {
    vtt: undefined,
    noVtt: false,
    caption: undefined,
    poster: undefined,
    maxWidth: "460px",
  }
);

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

const frameRef = ref<HTMLElement | null>(null);
const videoRef = ref<HTMLVideoElement | null>(null);
const trackRef = ref<HTMLTrackElement | null>(null);
const progressRef = ref<HTMLElement | null>(null);
const speedMenuWrapRef = ref<HTMLElement | null>(null);

const isPlaying = ref(false);
const isLoop = ref(true);
const subtitlesEnabled = ref(true);
const showStepsDrawer = ref(false);
const showSpeedMenu = ref(false);
const playbackRate = ref<number>(1);
const currentTime = ref(0);
const duration = ref(0);
const bufferedPercent = ref(0);
const isFullscreen = ref(false);
const isPip = ref(false);
const pipSupported = ref(false);
const hasLoadedMetadata = ref(false);

const cues = ref<CueItem[]>([]);
const activeCueIndex = ref(-1);
const activeCueText = ref("");
const usingNativeTrackFallback = ref(false);

const isDragging = ref(false);
const isHoveringProgress = ref(false);
const hoverPercent = ref(0);
const hoverTime = ref(0);

const DEMO_CDN_BASE = "https://storage.tgnav.org/wiki-demo";

function resolveDemoAssetUrl(rawUrl: string): string {
  if (rawUrl.startsWith("/assets/demo/")) {
    return `${DEMO_CDN_BASE}/${rawUrl.slice("/assets/demo/".length)}`;
  }
  return rawUrl;
}

const resolvedSrc = computed(() => resolveDemoAssetUrl(props.src));

const resolvedVtt = computed(() => {
  if (props.noVtt) return "";
  if (props.vtt) return resolveDemoAssetUrl(props.vtt);
  return resolvedSrc.value.replace(/\.mp4(\?.*)?$/i, ".vtt$1");
});

const playedPercent = computed(() => {
  if (!duration.value || duration.value <= 0) return 0;
  return Math.min(100, Math.max(0, (currentTime.value / duration.value) * 100));
});

const hoverCueText = computed(() => {
  if (!isHoveringProgress.value || cues.value.length === 0) return "";
  const t = hoverTime.value;
  const hit = cues.value.find((c) => t >= c.start && t <= c.end);
  return hit ? hit.text : "";
});

const hoverTooltipStyle = computed(() => {
  const clamped = Math.min(88, Math.max(12, hoverPercent.value));
  return { left: `${clamped}%` };
});

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const whole = Math.floor(sec);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

function syncActiveCue(t: number): void {
  if (cues.value.length === 0) {
    activeCueIndex.value = -1;
    activeCueText.value = "";
    return;
  }
  const idx = cues.value.findIndex((c) => t >= c.start && t <= c.end);
  activeCueIndex.value = idx;
  activeCueText.value = idx >= 0 ? cues.value[idx].text : "";
}

function readTrackCues(): void {
  const video = videoRef.value;
  if (!video || !resolvedVtt.value) return;

  const track = video.textTracks && video.textTracks.length > 0 ? video.textTracks[0] : null;
  if (!track) return;

  if (track.cues && track.cues.length > 0) {
    const parsed: CueItem[] = [];
    for (let i = 0; i < track.cues.length; i++) {
      const cue = track.cues[i] as TextTrackCue & { text?: string };
      const text = typeof cue.text === "string" ? cue.text.replace(/<[^>]+>/g, "").trim() : "";
      if (text) {
        parsed.push({
          start: cue.startTime,
          end: cue.endTime,
          text,
        });
      }
    }
    cues.value = parsed;
    usingNativeTrackFallback.value = false;
    track.mode = "hidden";
    syncActiveCue(video.currentTime || 0);
  } else if (hasLoadedMetadata.value) {
    usingNativeTrackFallback.value = true;
    track.mode = subtitlesEnabled.value ? "showing" : "disabled";
  }
}

function updateBuffered(): void {
  const video = videoRef.value;
  if (!video || !video.duration || video.buffered.length === 0) {
    bufferedPercent.value = 0;
    return;
  }
  const end = video.buffered.end(video.buffered.length - 1);
  bufferedPercent.value = Math.min(100, Math.max(0, (end / video.duration) * 100));
}

function togglePlay(): void {
  const video = videoRef.value;
  if (!video) return;
  if (video.paused) {
    void video.play().catch(() => {});
  } else {
    video.pause();
  }
}

function seekTo(targetSec: number): void {
  const video = videoRef.value;
  if (!video) return;
  const maxDur = duration.value || video.duration || 0;
  const clamped = Math.min(maxDur, Math.max(0, targetSec));
  video.currentTime = clamped;
  currentTime.value = clamped;
  syncActiveCue(clamped);
}

function seekBy(deltaSec: number): void {
  const video = videoRef.value;
  if (!video) return;
  seekTo((video.currentTime || 0) + deltaSec);
}

function restartVideo(): void {
  const video = videoRef.value;
  if (!video) return;
  seekTo(0);
  if (video.paused) {
    void video.play().catch(() => {});
  }
}

function jumpToCue(cue: CueItem): void {
  const video = videoRef.value;
  if (!video) return;
  seekTo(cue.start + 0.01);
  if (video.paused) {
    void video.play().catch(() => {});
  }
}

function setSpeed(rate: number): void {
  playbackRate.value = rate;
  if (videoRef.value) {
    videoRef.value.playbackRate = rate;
  }
  showSpeedMenu.value = false;
}

function toggleLoop(): void {
  isLoop.value = !isLoop.value;
  if (videoRef.value) {
    videoRef.value.loop = isLoop.value;
  }
}

function toggleSubtitles(): void {
  subtitlesEnabled.value = !subtitlesEnabled.value;
  const video = videoRef.value;
  if (video && video.textTracks && video.textTracks.length > 0 && usingNativeTrackFallback.value) {
    video.textTracks[0].mode = subtitlesEnabled.value ? "showing" : "disabled";
  }
}

function toggleStepsDrawer(): void {
  showStepsDrawer.value = !showStepsDrawer.value;
}

async function togglePip(): Promise<void> {
  if (typeof document === "undefined") return;
  const video = videoRef.value;
  if (!video || !pipSupported.value) return;
  try {
    if (document.pictureInPictureElement === video) {
      await document.exitPictureInPicture();
    } else {
      await video.requestPictureInPicture();
    }
  } catch {
    // 忽略浏览器权限或状态异常
  }
}

async function toggleFullscreen(): Promise<void> {
  if (typeof document === "undefined") return;
  const frame = frameRef.value as (HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
  if (!frame) return;

  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => Promise<void> | void;
  };
  const currentFs = doc.fullscreenElement || doc.webkitFullscreenElement;

  try {
    if (currentFs) {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
    } else if (frame.requestFullscreen) {
      await frame.requestFullscreen();
    } else if (frame.webkitRequestFullscreen) {
      await frame.webkitRequestFullscreen();
    }
  } catch {
    // 忽略全屏被拒绝的浏览器限制
  }
}

function getPercentFromPointerEvent(e: PointerEvent): number {
  const bar = progressRef.value;
  if (!bar) return 0;
  const rect = bar.getBoundingClientRect();
  if (rect.width <= 0) return 0;
  return Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
}

function handleProgressPointerDown(e: PointerEvent): void {
  if (!duration.value) return;
  isDragging.value = true;
  const bar = progressRef.value;
  if (bar && bar.setPointerCapture) {
    bar.setPointerCapture(e.pointerId);
  }
  const pct = getPercentFromPointerEvent(e);
  hoverPercent.value = pct;
  hoverTime.value = (pct / 100) * duration.value;
  seekTo(hoverTime.value);
}

function handleProgressPointerMove(e: PointerEvent): void {
  if (!duration.value) return;
  isHoveringProgress.value = true;
  const pct = getPercentFromPointerEvent(e);
  hoverPercent.value = pct;
  hoverTime.value = (pct / 100) * duration.value;
  if (isDragging.value) {
    seekTo(hoverTime.value);
  }
}

function handleProgressPointerUp(e: PointerEvent): void {
  if (!isDragging.value) return;
  isDragging.value = false;
  const bar = progressRef.value;
  if (bar && bar.hasPointerCapture && bar.hasPointerCapture(e.pointerId)) {
    bar.releasePointerCapture(e.pointerId);
  }
}

function handleProgressPointerLeave(): void {
  isHoveringProgress.value = false;
}

function handleKeydown(e: KeyboardEvent): void {
  const target = e.target as HTMLElement | null;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

  switch (e.key) {
    case " ":
    case "k":
    case "K":
      e.preventDefault();
      togglePlay();
      break;
    case "ArrowLeft":
      e.preventDefault();
      seekBy(-2);
      break;
    case "ArrowRight":
      e.preventDefault();
      seekBy(2);
      break;
    case "f":
    case "F":
      e.preventDefault();
      void toggleFullscreen();
      break;
    case "c":
    case "C":
      if (resolvedVtt.value) {
        e.preventDefault();
        toggleSubtitles();
      }
      break;
    case "l":
    case "L":
      e.preventDefault();
      toggleLoop();
      break;
    case "r":
    case "R":
      e.preventDefault();
      restartVideo();
      break;
  }
}

let parentDetails: HTMLDetailsElement | null = null;
let onLoadedMetadataHandler: (() => void) | null = null;
let onTimeUpdateHandler: (() => void) | null = null;
let onPlayHandler: (() => void) | null = null;
let onPauseHandler: (() => void) | null = null;
let onEndedHandler: (() => void) | null = null;
let onProgressHandler: (() => void) | null = null;
let onTrackLoadHandler: (() => void) | null = null;
let onCueChangeHandler: (() => void) | null = null;
let onFullscreenChangeHandler: (() => void) | null = null;
let onDocumentClickHandler: ((e: MouseEvent) => void) | null = null;
let onEnterPipHandler: (() => void) | null = null;
let onLeavePipHandler: (() => void) | null = null;
let onDetailsToggleHandler: (() => void) | null = null;

onMounted(() => {
  const video = videoRef.value;
  if (!video) return;

  if (typeof document !== "undefined") {
    pipSupported.value = Boolean(
      document.pictureInPictureEnabled && typeof video.requestPictureInPicture === "function"
    );
  }

  onLoadedMetadataHandler = () => {
    hasLoadedMetadata.value = true;
    duration.value = Number.isFinite(video.duration) ? video.duration : 0;
    video.playbackRate = playbackRate.value;
    updateBuffered();
    readTrackCues();
  };

  onTimeUpdateHandler = () => {
    currentTime.value = video.currentTime || 0;
    if (!duration.value && Number.isFinite(video.duration)) {
      duration.value = video.duration;
    }
    syncActiveCue(currentTime.value);
  };

  onPlayHandler = () => {
    isPlaying.value = true;
  };

  onPauseHandler = () => {
    isPlaying.value = false;
  };

  onEndedHandler = () => {
    isPlaying.value = false;
  };

  onProgressHandler = () => {
    updateBuffered();
  };

  onEnterPipHandler = () => {
    isPip.value = true;
  };

  onLeavePipHandler = () => {
    isPip.value = false;
  };

  video.addEventListener("loadedmetadata", onLoadedMetadataHandler);
  video.addEventListener("timeupdate", onTimeUpdateHandler);
  video.addEventListener("play", onPlayHandler);
  video.addEventListener("pause", onPauseHandler);
  video.addEventListener("ended", onEndedHandler);
  video.addEventListener("progress", onProgressHandler);
  video.addEventListener("enterpictureinpicture", onEnterPipHandler);
  video.addEventListener("leavepictureinpicture", onLeavePipHandler);

  if (video.readyState >= 1) {
    onLoadedMetadataHandler();
  }

  const trackEl = trackRef.value;
  if (trackEl) {
    onTrackLoadHandler = () => {
      readTrackCues();
    };
    trackEl.addEventListener("load", onTrackLoadHandler);
  }

  if (video.textTracks && video.textTracks.length > 0) {
    const firstTrack = video.textTracks[0];
    firstTrack.mode = "hidden";
    onCueChangeHandler = () => {
      readTrackCues();
      syncActiveCue(video.currentTime || 0);
    };
    firstTrack.addEventListener("cuechange", onCueChangeHandler);
  }

  if (typeof document !== "undefined") {
    onFullscreenChangeHandler = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const fsEl = doc.fullscreenElement || doc.webkitFullscreenElement;
      isFullscreen.value = Boolean(fsEl && frameRef.value && fsEl === frameRef.value);
    };
    document.addEventListener("fullscreenchange", onFullscreenChangeHandler);
    document.addEventListener("webkitfullscreenchange", onFullscreenChangeHandler);

    onDocumentClickHandler = (e: MouseEvent) => {
      if (!showSpeedMenu.value) return;
      const wrap = speedMenuWrapRef.value;
      if (wrap && !wrap.contains(e.target as Node)) {
        showSpeedMenu.value = false;
      }
    };
    document.addEventListener("click", onDocumentClickHandler);
  }

  parentDetails = video.closest("details");
  if (parentDetails) {
    onDetailsToggleHandler = () => {
      if (parentDetails && !parentDetails.open && !video.paused) {
        video.pause();
      }
    };
    parentDetails.addEventListener("toggle", onDetailsToggleHandler);
  }
});

onBeforeUnmount(() => {
  const video = videoRef.value;
  if (video) {
    if (onLoadedMetadataHandler) video.removeEventListener("loadedmetadata", onLoadedMetadataHandler);
    if (onTimeUpdateHandler) video.removeEventListener("timeupdate", onTimeUpdateHandler);
    if (onPlayHandler) video.removeEventListener("play", onPlayHandler);
    if (onPauseHandler) video.removeEventListener("pause", onPauseHandler);
    if (onEndedHandler) video.removeEventListener("ended", onEndedHandler);
    if (onProgressHandler) video.removeEventListener("progress", onProgressHandler);
    if (onEnterPipHandler) video.removeEventListener("enterpictureinpicture", onEnterPipHandler);
    if (onLeavePipHandler) video.removeEventListener("leavepictureinpicture", onLeavePipHandler);
    if (video.textTracks && video.textTracks.length > 0 && onCueChangeHandler) {
      video.textTracks[0].removeEventListener("cuechange", onCueChangeHandler);
    }
  }
  if (trackRef.value && onTrackLoadHandler) {
    trackRef.value.removeEventListener("load", onTrackLoadHandler);
  }
  if (typeof document !== "undefined") {
    if (onFullscreenChangeHandler) {
      document.removeEventListener("fullscreenchange", onFullscreenChangeHandler);
      document.removeEventListener("webkitfullscreenchange", onFullscreenChangeHandler);
    }
    if (onDocumentClickHandler) {
      document.removeEventListener("click", onDocumentClickHandler);
    }
  }
  if (parentDetails && onDetailsToggleHandler) {
    parentDetails.removeEventListener("toggle", onDetailsToggleHandler);
  }
});
</script>

<template>
  <figure
    class="tgwiki-demo-video"
    :style="{ maxWidth: props.maxWidth }"
    tabindex="0"
    @keydown="handleKeydown"
  >
    <div
      ref="frameRef"
      class="tgwiki-demo-video__frame"
      :class="{ 'is-fullscreen': isFullscreen }"
    >
      <div
        class="tgwiki-demo-video__stage"
        @click="togglePlay"
        @dblclick.prevent="toggleFullscreen"
      >
        <video
          ref="videoRef"
          class="tgwiki-demo-video__player"
          crossorigin="anonymous"
          :loop="isLoop"
          muted
          playsinline
          preload="metadata"
          :poster="props.poster || undefined"
        >
          <source :src="resolvedSrc" type="video/mp4" />
          <track
            v-if="resolvedVtt"
            ref="trackRef"
            kind="subtitles"
            :src="resolvedVtt"
            srclang="zh"
            label="中文字幕"
          />
        </video>

        <button
          v-if="!isPlaying"
          type="button"
          class="tgwiki-demo-video__center-play"
          aria-label="播放演示视频"
          @click.stop="togglePlay"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.8-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
          </svg>
        </button>

        <div
          v-if="isFullscreen && subtitlesEnabled && activeCueText && !usingNativeTrackFallback"
          class="tgwiki-demo-video__subtitle-float"
        >
          {{ activeCueText }}
        </div>
      </div>

      <div
        v-if="!isFullscreen && resolvedVtt && subtitlesEnabled && !usingNativeTrackFallback"
        class="tgwiki-demo-video__subtitle"
        :class="{ 'is-empty': !activeCueText }"
        aria-live="polite"
      >
        <span class="tgwiki-demo-video__subtitle-text">
          {{ activeCueText || (cues.length > 0 ? "点击播放即可查看同步中文步骤字幕" : "正在加载中文字幕...") }}
        </span>
      </div>

      <div class="tgwiki-demo-video__controls">
        <div
          ref="progressRef"
          class="tgwiki-demo-video__progress"
          role="slider"
          aria-label="播放进度"
          :aria-valuemin="0"
          :aria-valuemax="Math.round(duration)"
          :aria-valuenow="Math.round(currentTime)"
          @pointerdown="handleProgressPointerDown"
          @pointermove="handleProgressPointerMove"
          @pointerup="handleProgressPointerUp"
          @pointercancel="handleProgressPointerUp"
          @pointerleave="handleProgressPointerLeave"
        >
          <div
            v-if="isHoveringProgress && duration > 0"
            class="tgwiki-demo-video__tooltip"
            :style="hoverTooltipStyle"
          >
            <span class="tgwiki-demo-video__tooltip-time">{{ formatTime(hoverTime) }}</span>
            <span v-if="hoverCueText" class="tgwiki-demo-video__tooltip-text">{{ hoverCueText }}</span>
          </div>

          <div class="tgwiki-demo-video__track">
            <div
              class="tgwiki-demo-video__buffered"
              :style="{ width: `${bufferedPercent}%` }"
            />
            <div
              class="tgwiki-demo-video__played"
              :style="{ width: `${playedPercent}%` }"
            />
            <span
              v-for="(cue, idx) in cues"
              :key="idx"
              class="tgwiki-demo-video__marker"
              :class="{ 'is-active': idx === activeCueIndex }"
              :style="{ left: `${duration > 0 ? Math.min(99, (cue.start / duration) * 100) : 0}%` }"
            />
            <div
              class="tgwiki-demo-video__thumb"
              :style="{ left: `${playedPercent}%` }"
            />
          </div>
        </div>

        <div class="tgwiki-demo-video__toolbar">
          <div class="tgwiki-demo-video__group">
            <button
              type="button"
              class="tgwiki-demo-video__btn"
              :title="isPlaying ? '暂停 (Space)' : '播放 (Space)'"
              :aria-label="isPlaying ? '暂停' : '播放'"
              @click="togglePlay"
            >
              <svg v-if="isPlaying" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            </button>

            <button
              type="button"
              class="tgwiki-demo-video__btn"
              title="后退 2 秒 (←)"
              aria-label="后退 2 秒"
              @click="seekBy(-2)"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M11 18V6l-8.5 6 8.5 6zm.5-6 8.5 6V6l-8.5 6z" />
              </svg>
            </button>

            <button
              type="button"
              class="tgwiki-demo-video__btn"
              title="前进 2 秒 (→)"
              aria-label="前进 2 秒"
              @click="seekBy(2)"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="m4 18 8.5-6L4 6v12zm9-12v12l8.5-6L13 6z" />
              </svg>
            </button>

            <button
              type="button"
              class="tgwiki-demo-video__btn"
              title="重头播放 (R)"
              aria-label="重头播放"
              @click="restartVideo"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z" />
              </svg>
            </button>

            <span class="tgwiki-demo-video__time">
              {{ formatTime(currentTime) }} / {{ formatTime(duration) }}
            </span>
          </div>

          <div class="tgwiki-demo-video__group">
            <div ref="speedMenuWrapRef" class="tgwiki-demo-video__speed-wrap">
              <button
                type="button"
                class="tgwiki-demo-video__btn tgwiki-demo-video__btn--text"
                :class="{ 'is-active': playbackRate !== 1 }"
                title="倍速播放"
                aria-label="倍速播放"
                @click.stop="showSpeedMenu = !showSpeedMenu"
              >
                {{ playbackRate }}x
              </button>
              <div v-if="showSpeedMenu" class="tgwiki-demo-video__speed-menu">
                <button
                  v-for="rate in SPEED_OPTIONS"
                  :key="rate"
                  type="button"
                  class="tgwiki-demo-video__speed-item"
                  :class="{ 'is-active': playbackRate === rate }"
                  @click="setSpeed(rate)"
                >
                  {{ rate }}x
                </button>
              </div>
            </div>

            <button
              type="button"
              class="tgwiki-demo-video__btn"
              :class="{ 'is-active': isLoop }"
              title="循环播放 (L)"
              aria-label="循环播放"
              @click="toggleLoop"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z" />
              </svg>
            </button>

            <button
              v-if="resolvedVtt"
              type="button"
              class="tgwiki-demo-video__btn"
              :class="{ 'is-active': subtitlesEnabled }"
              title="切换中文字幕 (C)"
              aria-label="切换中文字幕"
              @click="toggleSubtitles"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M19 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-8 7H9.5v-.5h-2v3h2V13H11v1c0 .55-.45 1-1 1H7c-.55 0-1-.45-1-1v-4c0-.55.45-1 1-1h3c.55 0 1 .45 1 1v1zm7 0h-1.5v-.5h-2v3h2V13H18v1c0 .55-.45 1-1 1h-3c-.55 0-1-.45-1-1v-4c0-.55.45-1 1-1h3c.55 0 1 .45 1 1v1z" />
              </svg>
            </button>

            <button
              v-if="cues.length > 0"
              type="button"
              class="tgwiki-demo-video__btn"
              :class="{ 'is-active': showStepsDrawer }"
              title="步骤时间轴目录"
              aria-label="步骤时间轴目录"
              @click="toggleStepsDrawer"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z" />
              </svg>
            </button>

            <button
              v-if="pipSupported"
              type="button"
              class="tgwiki-demo-video__btn"
              :class="{ 'is-active': isPip }"
              title="画中画"
              aria-label="画中画"
              @click="togglePip"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M19 7h-8v6h8V7zm2-4H3c-1.1 0-2 .9-2 2v14c0 1.1.9 1.98 2 1.98h18c1.1 0 2-.88 2-1.98V5c0-1.1-.9-2-2-2zm0 16.01H3V4.98h18v14.03z" />
              </svg>
            </button>

            <button
              type="button"
              class="tgwiki-demo-video__btn"
              :class="{ 'is-active': isFullscreen }"
              :title="isFullscreen ? '退出全屏 (F)' : '全屏播放 (F)'"
              :aria-label="isFullscreen ? '退出全屏' : '全屏播放'"
              @click="toggleFullscreen"
            >
              <svg v-if="isFullscreen" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" />
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div v-if="showStepsDrawer && cues.length > 0" class="tgwiki-demo-video__steps">
        <button
          v-for="(cue, idx) in cues"
          :key="idx"
          type="button"
          class="tgwiki-demo-video__step-row"
          :class="{ 'is-active': idx === activeCueIndex }"
          @click="jumpToCue(cue)"
        >
          <span class="tgwiki-demo-video__step-time">{{ formatTime(cue.start) }}</span>
          <span class="tgwiki-demo-video__step-text">{{ cue.text }}</span>
        </button>
      </div>
    </div>

    <figcaption v-if="props.caption" class="tgwiki-demo-video__caption">
      {{ props.caption }}
    </figcaption>
  </figure>
</template>

<style scoped>
.tgwiki-demo-video,
.tgwiki-demo-video * {
  box-sizing: border-box;
}

.tgwiki-demo-video {
  width: 100%;
  margin: 12px auto;
  padding: 0;
  outline: none;
  font-family: var(--vp-font, inherit);
}

.tgwiki-demo-video__frame {
  display: flex;
  flex-direction: column;
  overflow: visible;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider, var(--border-color, #e2e8f0));
  background-color: var(--vp-c-bg, var(--bg-color, #ffffff));
  box-shadow: 0 2px 10px var(--vp-c-shadow, rgba(15, 23, 42, 0.06));
}

.tgwiki-demo-video__frame.is-fullscreen {
  width: 100%;
  height: 100%;
  border: none;
  border-radius: 0;
  background-color: #0b0f17;
}

.tgwiki-demo-video__stage {
  position: relative;
  width: 100%;
  overflow: hidden;
  border-radius: 9px 9px 0 0;
  background-color: #0f172a;
  cursor: pointer;
  -webkit-user-select: none;
  user-select: none;
}

.tgwiki-demo-video__frame.is-fullscreen .tgwiki-demo-video__stage {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0;
}

.tgwiki-demo-video__player {
  display: block;
  width: 100%;
  height: auto;
  max-height: 68vh;
  object-fit: contain;
}

.tgwiki-demo-video__frame.is-fullscreen .tgwiki-demo-video__player {
  height: 100%;
  max-height: 100%;
}

.tgwiki-demo-video__player::cue {
  background-color: rgba(15, 23, 42, 0.86);
  color: #ffffff;
  font-size: 1.15rem;
  font-weight: 500;
  line-height: 1.5;
}

.tgwiki-demo-video__center-play {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 54px;
  height: 54px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 999px;
  background-color: rgba(15, 23, 42, 0.72);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.16s ease, background-color 0.16s ease;
}

.tgwiki-demo-video__center-play:hover {
  transform: translate(-50%, -50%) scale(1.06);
  background-color: rgba(15, 23, 42, 0.88);
}

.tgwiki-demo-video__center-play svg {
  width: 26px;
  height: 26px;
}

.tgwiki-demo-video__subtitle {
  min-height: 44px;
  padding: 9px 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  border-top: 1px solid var(--vp-c-divider, var(--border-color, #e2e8f0));
  background-color: var(--vp-c-bg-alt, var(--bg-color-secondary, #f8fafc));
}

.tgwiki-demo-video__subtitle-text {
  font-size: 0.95rem;
  font-weight: 500;
  line-height: 1.5;
  color: var(--vp-c-text, var(--text-color, #1e293b));
}

.tgwiki-demo-video__subtitle.is-empty .tgwiki-demo-video__subtitle-text {
  font-weight: 400;
  font-size: 0.85rem;
  color: var(--vp-c-text-mute, var(--text-color-light, #64748b));
}

.tgwiki-demo-video__subtitle-float {
  position: absolute;
  left: 50%;
  bottom: 20px;
  transform: translateX(-50%);
  max-width: min(90%, 720px);
  padding: 8px 16px;
  border-radius: 8px;
  background-color: rgba(15, 23, 42, 0.82);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  color: #ffffff;
  font-size: 1.2rem;
  font-weight: 500;
  line-height: 1.5;
  text-align: center;
  pointer-events: none;
}

.tgwiki-demo-video__controls {
  padding: 6px 10px 8px;
  border-top: 1px solid var(--vp-c-divider, var(--border-color, #e2e8f0));
  background-color: var(--vp-c-bg, var(--bg-color, #ffffff));
  border-radius: 0 0 9px 9px;
}

.tgwiki-demo-video__frame.is-fullscreen .tgwiki-demo-video__controls {
  border-top-color: rgba(255, 255, 255, 0.14);
  background-color: rgba(15, 23, 42, 0.94);
  border-radius: 0;
  padding: 8px 16px 12px;
}

.tgwiki-demo-video__progress {
  position: relative;
  padding: 7px 0;
  cursor: pointer;
  touch-action: none;
}

.tgwiki-demo-video__track {
  position: relative;
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background-color: var(--vp-c-divider, #cbd5e1);
  transition: height 0.12s ease;
}

.tgwiki-demo-video__progress:hover .tgwiki-demo-video__track {
  height: 6px;
}

.tgwiki-demo-video__buffered {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  border-radius: 999px;
  background-color: var(--vp-c-text-mute, #94a3b8);
  opacity: 0.3;
}

.tgwiki-demo-video__played {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  border-radius: 999px;
  background-color: var(--vp-c-accent, #2196f3);
}

.tgwiki-demo-video__marker {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 3px;
  height: 7px;
  border-radius: 2px;
  background-color: var(--vp-c-bg, #ffffff);
  opacity: 0.85;
  pointer-events: none;
}

.tgwiki-demo-video__marker.is-active {
  background-color: var(--vp-c-accent, #2196f3);
}

.tgwiki-demo-video__thumb {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%) scale(0);
  width: 12px;
  height: 12px;
  border-radius: 999px;
  background-color: var(--vp-c-accent, #2196f3);
  border: 2px solid var(--vp-c-bg, #ffffff);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.28);
  transition: transform 0.12s ease;
  pointer-events: none;
}

.tgwiki-demo-video__progress:hover .tgwiki-demo-video__thumb {
  transform: translate(-50%, -50%) scale(1);
}

.tgwiki-demo-video__tooltip {
  position: absolute;
  bottom: 100%;
  transform: translateX(-50%);
  margin-bottom: 6px;
  padding: 5px 9px;
  border-radius: 6px;
  background-color: rgba(15, 23, 42, 0.92);
  color: #ffffff;
  font-size: 0.78rem;
  line-height: 1.35;
  max-width: 260px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 6px;
}

.tgwiki-demo-video__tooltip-time {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  opacity: 0.9;
  flex-shrink: 0;
}

.tgwiki-demo-video__tooltip-text {
  overflow: hidden;
  text-overflow: ellipsis;
}

.tgwiki-demo-video__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  flex-wrap: wrap;
}

.tgwiki-demo-video__group {
  display: flex;
  align-items: center;
  gap: 2px;
}

.tgwiki-demo-video__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 28px;
  padding: 0 5px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--vp-c-text-mute, var(--text-color-light, #64748b));
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.tgwiki-demo-video__btn:hover {
  background-color: var(--vp-c-bg-alt, rgba(148, 163, 184, 0.14));
  color: var(--vp-c-text, var(--text-color, #1e293b));
}

.tgwiki-demo-video__btn.is-active {
  color: var(--vp-c-accent, #2196f3);
}

.tgwiki-demo-video__frame.is-fullscreen .tgwiki-demo-video__btn {
  color: rgba(255, 255, 255, 0.8);
}

.tgwiki-demo-video__frame.is-fullscreen .tgwiki-demo-video__btn:hover {
  background-color: rgba(255, 255, 255, 0.12);
  color: #ffffff;
}

.tgwiki-demo-video__frame.is-fullscreen .tgwiki-demo-video__btn.is-active {
  color: var(--vp-c-accent, #60a5fa);
}

.tgwiki-demo-video__btn svg {
  width: 18px;
  height: 18px;
}

.tgwiki-demo-video__btn--text {
  font-size: 0.78rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding: 0 7px;
}

.tgwiki-demo-video__time {
  margin-left: 4px;
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-mute, var(--text-color-light, #64748b));
  -webkit-user-select: none;
  user-select: none;
}

.tgwiki-demo-video__frame.is-fullscreen .tgwiki-demo-video__time {
  color: rgba(255, 255, 255, 0.82);
}

.tgwiki-demo-video__speed-wrap {
  position: relative;
}

.tgwiki-demo-video__speed-menu {
  position: absolute;
  right: 0;
  bottom: calc(100% + 6px);
  min-width: 68px;
  padding: 4px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider, var(--border-color, #e2e8f0));
  background-color: var(--vp-c-bg, var(--bg-color, #ffffff));
  box-shadow: 0 6px 18px var(--vp-c-shadow, rgba(15, 23, 42, 0.14));
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 20;
}

.tgwiki-demo-video__speed-item {
  width: 100%;
  padding: 5px 8px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: var(--vp-c-text, var(--text-color, #1e293b));
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  text-align: center;
  cursor: pointer;
}

.tgwiki-demo-video__speed-item:hover {
  background-color: var(--vp-c-bg-alt, #f1f5f9);
}

.tgwiki-demo-video__speed-item.is-active {
  color: var(--vp-c-accent, #2196f3);
  font-weight: 600;
  background-color: var(--vp-c-bg-alt, #f1f5f9);
}

.tgwiki-demo-video__steps {
  max-height: 188px;
  overflow-y: auto;
  border-top: 1px solid var(--vp-c-divider, var(--border-color, #e2e8f0));
  background-color: var(--vp-c-bg-alt, var(--bg-color-secondary, #f8fafc));
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.tgwiki-demo-video__step-row {
  width: 100%;
  padding: 6px 8px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--vp-c-text, var(--text-color, #1e293b));
  font-size: 0.84rem;
  line-height: 1.45;
  text-align: left;
  cursor: pointer;
  display: flex;
  align-items: baseline;
  gap: 8px;
  transition: background-color 0.15s ease;
}

.tgwiki-demo-video__step-row:hover {
  background-color: var(--vp-c-bg, rgba(148, 163, 184, 0.12));
}

.tgwiki-demo-video__step-row.is-active {
  background-color: var(--vp-c-bg, #ffffff);
  color: var(--vp-c-accent, #2196f3);
  font-weight: 500;
}

.tgwiki-demo-video__step-time {
  font-size: 0.76rem;
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-mute, var(--text-color-light, #64748b));
  flex-shrink: 0;
}

.tgwiki-demo-video__step-row.is-active .tgwiki-demo-video__step-time {
  color: var(--vp-c-accent, #2196f3);
}

.tgwiki-demo-video__step-text {
  min-width: 0;
}

.tgwiki-demo-video__caption {
  padding: 8px 10px 2px;
  font-size: 0.86rem;
  line-height: 1.5;
  text-align: center;
  color: var(--vp-c-text-mute, var(--text-color-light, #64748b));
}

@media (max-width: 640px) {
  .tgwiki-demo-video {
    max-width: 100% !important;
  }

  .tgwiki-demo-video__subtitle {
    min-height: 40px;
    padding: 8px 10px;
  }

  .tgwiki-demo-video__subtitle-text {
    font-size: 0.9rem;
  }

  .tgwiki-demo-video__subtitle-float {
    font-size: 1rem;
    bottom: 14px;
    padding: 6px 12px;
  }
}
</style>
