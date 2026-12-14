"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ResolvedChapterVideo } from "@/lib/chapter-videos";
import { formatVideoDuration } from "@/lib/chapter-videos";

export interface ChapterVideoPlayerProps {
  video: ResolvedChapterVideo;
  onClose: () => void;
}

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const;

export default function ChapterVideoPlayer({ video, onClose }: ChapterVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [rate, setRate] = useState<number>(1);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [subtitlesOn, setSubtitlesOn] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<boolean>(false);

  const seekTo = useCallback((sec: number) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, sec);
    void el.play().catch(() => {});
  }, []);

  const changeRate = useCallback((nextRate: number) => {
    setRate(nextRate);
    if (videoRef.current) {
      videoRef.current.playbackRate = nextRate;
    }
  }, []);

  const toggleSubtitles = useCallback(() => {
    setSubtitlesOn((prev) => {
      const next = !prev;
      const el = videoRef.current;
      const track = el?.textTracks?.[0];
      if (track) {
        track.mode = next ? "showing" : "hidden";
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      const el = videoRef.current;
      if (!el) return;
      if (e.key === " " && e.target === document.body) {
        e.preventDefault();
        if (el.paused) void el.play().catch(() => {});
        else el.pause();
      } else if (e.key === "ArrowLeft") {
        el.currentTime = Math.max(0, el.currentTime - 5);
      } else if (e.key === "ArrowRight") {
        el.currentTime = Math.min(el.duration || Infinity, el.currentTime + 5);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const activeSegmentIdx = video.segments.reduce((acc, seg, idx) => {
    return currentTime >= seg.startSec ? idx : acc;
  }, -1);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`《${video.title}》精讲视频`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-4xl rounded-xl bg-[var(--bg-card)] border border-[var(--border-strong)] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* 顶栏 */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-[var(--border-light)] bg-[var(--bg-secondary)]/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-block w-2 h-2 rounded-full bg-[var(--color-accent-vermilion)] shrink-0" />
            <h2 className="text-sm sm:text-base font-serif font-medium text-[var(--text-primary)] truncate">
              《{video.title}》水墨原文精讲
            </h2>
            {video.durationSec > 0 && (
              <span className="text-xs text-[var(--text-muted)] shrink-0">
                {formatVideoDuration(video.durationSec)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭视频播放器"
            className="px-2.5 py-1 text-xs rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--hover-bg)] transition-colors cursor-pointer"
          >
            关闭 (Esc)
          </button>
        </div>

        {/* 视频主画面 */}
        <div className="relative bg-[#1a1612] aspect-video w-full">
          {loadError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-[#f4edde]">
              <p className="text-base font-serif mb-2">精讲视频暂未加载成功</p>
              <p className="text-xs text-[#cfc2a8] max-w-md mb-4 leading-relaxed">
                视频托管于独立静态节点（{video.videoUrl}），可能尚未完成上传或当前网络受限。
              </p>
              <button
                type="button"
                onClick={() => {
                  setLoadError(false);
                  videoRef.current?.load();
                }}
                className="px-4 py-1.5 rounded-md bg-[var(--color-accent-vermilion)] text-white text-xs hover:opacity-90 cursor-pointer"
              >
                重试加载
              </button>
            </div>
          ) : (
            <video
              ref={videoRef}
              controls
              playsInline
              preload="none"
              crossOrigin="anonymous"
              poster={video.posterUrl}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onError={() => setLoadError(true)}
              className="w-full h-full object-contain"
            >
              <source src={video.videoUrl} type="video/mp4" />
              <track
                kind="subtitles"
                src={video.vttUrl}
                srcLang="zh-CN"
                label="中文字幕"
                default={subtitlesOn}
              />
            </video>
          )}
        </div>

        {/* 控件栏：倍速 + 字幕开关 */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2.5 border-t border-[var(--border-light)] bg-[var(--bg-secondary)]/40 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-[var(--text-muted)] mr-1">倍速</span>
            {PLAYBACK_RATES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => changeRate(r)}
                className={`px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                  rate === r
                    ? "bg-[var(--color-accent-vermilion)] text-white border-[var(--color-accent-vermilion)]"
                    : "border-[var(--border-light)] text-[var(--text-secondary)] hover:bg-[var(--hover-bg)]"
                }`}
              >
                {r}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleSubtitles}
            className={`px-2.5 py-0.5 rounded border transition-colors cursor-pointer ${
              subtitlesOn
                ? "border-[var(--color-accent-vermilion)]/50 text-[var(--color-accent-vermilion)] bg-[var(--color-accent-vermilion)]/10"
                : "border-[var(--border-light)] text-[var(--text-muted)]"
            }`}
          >
            字幕：{subtitlesOn ? "开" : "关"}
          </button>
        </div>

        {/* 分段跳转条 */}
        {video.segments.length > 0 && (
          <div className="px-4 sm:px-5 py-3 border-t border-[var(--border-light)] overflow-y-auto max-h-36">
            <div className="text-xs text-[var(--text-muted)] mb-2">按原文段落跳转</div>
            <div className="flex flex-wrap gap-1.5">
              {video.segments.map((seg, idx) => {
                const isActive = idx === activeSegmentIdx;
                return (
                  <button
                    key={`${seg.label}-${seg.startSec}`}
                    type="button"
                    onClick={() => seekTo(seg.startSec)}
                    className={`px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[var(--color-accent-vermilion)]/15 border-[var(--color-accent-vermilion)]/60 text-[var(--color-accent-vermilion)] font-medium"
                        : "border-[var(--border-light)] text-[var(--text-secondary)] hover:bg-[var(--hover-bg)]"
                    }`}
                  >
                    {seg.label} · {formatVideoDuration(seg.startSec)}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
