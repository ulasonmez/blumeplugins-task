"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type CalendarVideo = {
    id: string;
    name: string;
    /** "YYYY-MM-DD" (plugin detayındaki tarih alanı) */
    startDate?: string;
    /** "YYYY-MM-DD"; doluysa video bitmiş sayılır */
    endDate?: string;
};

const WEEKDAYS = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"];
const FIRST_MONTH_INDEX = 2026 * 12;

const pad = (value: number) => String(value).padStart(2, "0");

// Tarihler saat dilimi kaymasını önlemek için metin olarak karşılaştırılır.
const monthKey = (date?: string) => date?.slice(0, 7) ?? "";

const formatDay = (date: string, viewedYear: number) => {
    const [year, month, day] = date.split("-").map(Number);
    return new Intl.DateTimeFormat("tr-TR", {
        day: "numeric",
        month: "short",
        year: year === viewedYear ? undefined : "numeric",
    }).format(new Date(year, month - 1, day));
};

export function VideoCalendar({ videos }: { videos: CalendarVideo[] }) {
    const today = new Date();
    const currentMonth = today.getFullYear() * 12 + today.getMonth();
    const [viewMonth, setViewMonth] = useState(currentMonth);
    const year = Math.floor(viewMonth / 12);
    const month = viewMonth % 12;

    const shiftMonth = (delta: number) => {
        setViewMonth(previous => Math.min(currentMonth, Math.max(FIRST_MONTH_INDEX, previous + delta)));
    };

    const viewKey = `${year}-${pad(month + 1)}`;
    const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    const monthTitle = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" })
        .format(new Date(year, month, 1));

    // Bu ay bitenler (önceki ayda başlamış olsa da)
    const finished = videos
        .filter(video => monthKey(video.endDate) === viewKey)
        .sort((a, b) => a.endDate!.localeCompare(b.endDate!));

    // Bu ay başlayıp bu ay içinde bitmeyenler
    const unfinished = videos
        .filter(video => monthKey(video.startDate) === viewKey && (!video.endDate || monthKey(video.endDate) > viewKey))
        .sort((a, b) => a.startDate!.localeCompare(b.startDate!));

    const totalFinished = videos.filter(video => video.endDate).length;

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Hafta pazartesiden başlar
    const leadingBlanks = (new Date(year, month, 1).getDay() + 6) % 7;

    return (
        <section aria-label="Video takvimim" className="w-full max-w-2xl mx-auto rounded-xl border border-slate-700 bg-[#2b2b30] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[#a8e6cf]">
                    <CalendarDays className="w-4 h-4" /> Video Takvimim
                </h2>
                <div className="flex items-center gap-1">
                    <button type="button" onClick={() => shiftMonth(-1)} disabled={viewMonth <= FIRST_MONTH_INDEX} aria-label="Önceki ay" className="p-1 rounded text-slate-400 enabled:hover:text-white enabled:hover:bg-slate-700 disabled:opacity-40">
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span aria-live="polite" className="min-w-28 text-center text-sm font-medium text-slate-200">{monthTitle}</span>
                    <button type="button" onClick={() => shiftMonth(1)} disabled={viewMonth >= currentMonth} aria-label="Sonraki ay" className="p-1 rounded text-slate-400 enabled:hover:text-white enabled:hover:bg-slate-700 disabled:opacity-40">
                        <ChevronRight className="w-4 h-4" />
                    </button>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
                <div className="w-full max-w-56 mx-auto sm:mx-0 shrink-0">
                    <div className="grid grid-cols-7 text-center">
                        {WEEKDAYS.map(day => (
                            <span key={day} className="text-[10px] text-slate-500 pb-1">{day}</span>
                        ))}
                        {Array.from({ length: leadingBlanks }, (_, index) => <span key={`blank-${index}`} />)}
                        {Array.from({ length: daysInMonth }, (_, index) => {
                            const day = index + 1;
                            const dateKey = `${viewKey}-${pad(day)}`;
                            const started = videos.filter(video => video.startDate === dateKey);
                            const ended = videos.filter(video => video.endDate === dateKey);
                            const title = [
                                ...started.map(video => `Başladı: ${video.name}`),
                                ...ended.map(video => `Bitti: ${video.name}`),
                            ].join("\n");

                            return (
                                <div
                                    key={dateKey}
                                    title={title || undefined}
                                    className={cn(
                                        "h-7 flex flex-col items-center justify-center rounded text-[11px] leading-none",
                                        title ? "bg-[#1e1e24] text-white font-semibold" : "text-slate-400",
                                        dateKey === todayKey && "ring-1 ring-[#a8e6cf]"
                                    )}
                                >
                                    {day}
                                    <span className="flex gap-0.5 h-1 mt-0.5">
                                        {started.length > 0 && <span className="w-1 h-1 rounded-full bg-amber-400" />}
                                        {ended.length > 0 && <span className="w-1 h-1 rounded-full bg-emerald-400" />}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                    <div className="flex justify-center gap-3 mt-2 text-[10px] text-slate-500">
                        <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> başlangıç</span>
                        <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> bitiş</span>
                    </div>
                </div>

                <div className="flex-1 min-w-0 flex flex-col">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold">{finished.length} video bitti</span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-semibold">{unfinished.length} bitmedi</span>
                        <span className="ml-auto text-slate-500">Toplam biten: {totalFinished}</span>
                    </div>

                    {finished.length + unfinished.length === 0 ? (
                        <p className="py-6 text-center text-sm text-slate-500">Bu ayda video yok.</p>
                    ) : (
                        <ul className="mt-2 max-h-44 overflow-y-auto space-y-1 pr-1">
                            {[...finished, ...unfinished].map(video => {
                                const isFinished = monthKey(video.endDate) === viewKey;
                                return (
                                    <li key={video.id}>
                                        <Link href={`/plugin/${video.id}`} className="flex items-center gap-2 rounded bg-[#1e1e24] px-2 py-1.5 hover:bg-slate-700 transition-colors">
                                            <span className={cn("w-2 h-2 shrink-0 rounded-full", isFinished ? "bg-emerald-400" : "bg-amber-400")} />
                                            <span className="flex-1 min-w-0 truncate text-sm text-slate-200" title={video.name}>{video.name}</span>
                                            <span className="shrink-0 text-[11px] text-slate-400">
                                                {video.startDate ? formatDay(video.startDate, year) : "?"}
                                                {" → "}
                                                {video.endDate ? formatDay(video.endDate, year) : "devam"}
                                            </span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            </div>
        </section>
    );
}
