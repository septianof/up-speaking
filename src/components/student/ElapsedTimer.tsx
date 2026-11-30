"use client";

import React, { useEffect, useState, useRef } from "react";
import { Clock } from "lucide-react";

export interface ElapsedTimerProps {
  initialSeconds?: number;
  onTick?: (seconds: number) => void;
  isPaused?: boolean;
  expiresAt?: string;
  serverTimeOffsetMs?: number;
  onExpire?: () => void;
}

export const ElapsedTimer: React.FC<ElapsedTimerProps> = ({
  initialSeconds = 0,
  onTick,
  isPaused = false,
  expiresAt,
  serverTimeOffsetMs = 0,
  onExpire,
}) => {
  const [seconds, setSeconds] = useState(initialSeconds);
  const onTickRef = useRef(onTick);
  const onExpireRef = useRef(onExpire);
  const expiredRef = useRef(false);

  useEffect(() => {
    onTickRef.current = onTick;
  }, [onTick]);
  useEffect(() => { onExpireRef.current = onExpire; }, [onExpire]);

  // Sinkronkan state saat props initialSeconds diperbarui (misal saat data server selesai dimuat)
  useEffect(() => {
    setSeconds(initialSeconds);
  }, [initialSeconds]);

  useEffect(() => {
    if (isPaused) return;

    const update = () => {
      if (expiresAt) {
        const remaining = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - (Date.now() + serverTimeOffsetMs)) / 1000));
        setSeconds(remaining);
        if (remaining === 0 && !expiredRef.current) {
          expiredRef.current = true;
          onExpireRef.current?.();
        }
        return;
      }
      setSeconds((prev) => {
        const next = prev + 1;
        if (onTickRef.current) onTickRef.current(next);
        return next;
      });
    };
    update();
    const interval = setInterval(update, 1000);

    return () => clearInterval(interval);
  }, [isPaused, expiresAt, serverTimeOffsetMs]);

  const formatTime = (totalSeconds: number) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;

    if (hrs > 0) {
      return `${hrs.toString().padStart(2, "0")}:${mins
        .toString()
        .padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    }
    return `${mins.toString().padStart(2, "0")}:${secs
      .toString()
      .padStart(2, "0")}`;
  };

  return (
    <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-full bg-sky-soft border-2 border-primary-200/80 text-text-primary text-xs font-bold shadow-2xs font-kid">
      <Clock className="w-3.5 h-3.5 text-primary-500 animate-spin" style={{ animationDuration: "10s" }} />
      <span className="text-text-muted font-normal hidden sm:inline">Sisa waktu:</span>
      <span className="font-mono text-xs sm:text-sm tracking-wide text-primary-800 font-bold">
        {formatTime(seconds)}
      </span>
    </div>
  );
};
