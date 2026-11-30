import type { FetchResult, FetchResultWithData } from "@/types";
import { addFavoriteTalk, removeFavoriteTalk, getFavoriteTalkIds } from "./server";
import type { Session } from "./type";

export function getSessionStart(session: Session): Date | null {
    const raw = session.startTimeZulu ?? session.startTime
    if (!raw) return null
    const date = new Date(raw)
    return isNaN(date.getTime()) ? null : date
};

export function sortSessionsByStart(sessions: Session[]): Session[] {
    return [...sessions].sort((a, b) => {
        const at = getSessionStart(a)?.getTime() ?? Infinity
        const bt = getSessionStart(b)?.getTime() ?? Infinity
        if (at !== bt) return at - bt
        return (a.room ?? '').localeCompare(b.room ?? '', undefined, { numeric: true })
    })
};

const CONFERENCE_TIME_ZONE = 'Europe/Oslo';

function getOsloParts(date: Date) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: CONFERENCE_TIME_ZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).formatToParts(date)

    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00'
    return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour'), minute: get('minute') }
};

export function formatTime(date: Date | null): string | null {
    if (!date) return null;
    const { hour, minute } = getOsloParts(date);
    return `${hour}:${minute}`;
};

export function getSessionEnd(session: Session): Date | null {
    const raw = session.endTimeZulu ?? session.endTime
    if (raw) {
        const date = new Date(raw)
        if (!isNaN(date.getTime())) return date
    }
    const start = getSessionStart(session)
    const lengthMin = Number(session.length)
    if (start && lengthMin) return new Date(start.getTime() + lengthMin * 60000)
    return null
};

export const getDay = (date: Date | null): string | null => {
    if (!date) return null;
    return date.getDay() === 3 ? "Wednesday" : date.getDay() === 4 ? "Thursday" : null;
};

function getStoredFavorites(): string[] {
    const value: unknown = JSON.parse(localStorage.getItem("favorites") ?? "[]");
    if (!Array.isArray(value) || !value.every((id: unknown): id is string => typeof id === "string")) {
        throw new Error("Invalid stored favorites.");
    }
    return value;
}

export const saveFavorite = async (sessionId: string, isLoggedIn: boolean): Promise<FetchResult> => {
    if (isLoggedIn) {
        const result = await addFavoriteTalk(sessionId);
        return result;
    }
    const favorites = getStoredFavorites();
    if (!favorites.includes(sessionId)) {
        favorites.push(sessionId);
        localStorage.setItem("favorites", JSON.stringify(favorites));
    }
    return "SUCCESS";
};

export const removeFavorite = async (sessionId: string, isLoggedIn: boolean): Promise<FetchResult> => {
    if (isLoggedIn) {
        const result = await removeFavoriteTalk(sessionId);
        return result;
    }
    const favorites = getStoredFavorites();
    const index = favorites.indexOf(sessionId);
    if (index !== -1) {
        favorites.splice(index, 1);
        localStorage.setItem("favorites", JSON.stringify(favorites));
    }
    return "SUCCESS";
};

export const getFavorites = async (isLoggedIn: boolean): Promise<FetchResultWithData<string[]>> => {
    if (isLoggedIn) {
        const result = await getFavoriteTalkIds();
        return result;
    }
    return getStoredFavorites();
};

export const capitalize = (str: string): string => {
    if (!str || str.length === 0) return "";
    return str.at(0)?.toUpperCase() + str.slice(1);
};