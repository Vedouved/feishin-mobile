/**
 * Web/Android implementation of the remote lyrics providers.
 *
 * The Electron build fetches internet lyrics through the main process
 * (`window.api.lyrics`). The web/Android build has no IPC bridge, so this
 * module talks to the providers directly from the renderer. On Android the
 * requests go through Capacitor's native HTTP bridge, which bypasses the
 * cross-origin restrictions a WebView `fetch` would hit. In a plain browser
 * only LRCLIB is reachable (it sends `Access-Control-Allow-Origin: *`).
 *
 * Matching mirrors the Electron implementation: search, rank with Fuse, then
 * take the best result above a confidence threshold instead of relying on an
 * exact match.
 */
import { CapacitorHttp } from '@capacitor/core';
import Fuse, { FuseResult, IFuseOptions } from 'fuse.js';

import { useSettingsStore } from '/@/renderer/store';
import { isCapacitorNative } from '/@/renderer/utils/is-capacitor';
import {
    InternetProviderLyricResponse,
    InternetProviderLyricSearchResponse,
    LyricGetQuery,
    LyricSearchQuery,
    LyricSource,
    QueueSong,
} from '/@/shared/types/domain-types';

const LRCLIB_GET_URL = 'https://lrclib.net/api/get';
const LRCLIB_SEARCH_URL = 'https://lrclib.net/api/search';
const NETEASE_SEARCH_URL = 'https://music.163.com/api/search/get';
const NETEASE_LYRICS_URL = 'https://music.163.com/api/song/lyric';
const GENIUS_SEARCH_URL = 'https://genius.com/api/search/song';
const SIMPMUSIC_API_URL = 'https://api-lyrics.simpmusic.org/v1';

const TIMEOUT_MS = 5000;
const MATCH_THRESHOLD = 0.55;

// Some providers (notably Genius) reject requests without a browser-like
// user agent, so we present one for those requests.
const BROWSER_HEADERS = {
    Accept: 'application/json, text/plain, */*',
    'User-Agent':
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
};

interface GeniusResult {
    artist_names: string;
    full_title: string;
    title: string;
    url: string;
}

interface GeniusSearchResponse {
    response?: {
        sections?: Array<{
            hits?: Array<{
                result: GeniusResult;
            }>;
        }>;
    };
}

type HttpParams = Record<string, number | string>;

interface LrcLibSearchResponse {
    artistName: string;
    id: number;
    name: string;
    plainLyrics: null | string;
    syncedLyrics: null | string;
}

interface LrcLibTrackResponse {
    plainLyrics: null | string;
    syncedLyrics: null | string;
}

interface NetEaseArtist {
    name: string;
}

interface NetEaseLyricsResponse {
    lrc?: {
        lyric?: string;
    };
}

interface NetEaseSearchResponse {
    result?: {
        songs?: NetEaseSong[];
    };
}

interface NetEaseSong {
    artists?: NetEaseArtist[];
    id: number;
    name: string;
}

interface SimpMusicLyricsResponse {
    data?: SimpMusicSong[];
}

interface SimpMusicSearchResponse {
    data?: SimpMusicSong[];
}

interface SimpMusicSong {
    artistName: string;
    plainLyric?: string;
    songTitle: string;
    syncedLyrics?: string;
    videoId: string;
}

const isSourceAvailable = (source: LyricSource) => {
    // SimpMusic's API now rejects non-SimpMusic clients, so it can't be used
    // from this shell. The remaining providers work through the native bridge.
    if (source === LyricSource.SIMPMUSIC) {
        return false;
    }

    return source === LyricSource.LRCLIB || isCapacitorNative();
};

const getEnabledSources = (): LyricSource[] =>
    useSettingsStore.getState().lyrics.sources.filter((source) => isSourceAvailable(source));

const parseData = <T>(data: unknown): null | T => {
    if (typeof data !== 'string') {
        return (data ?? null) as null | T;
    }

    try {
        return JSON.parse(data) as T;
    } catch {
        return null;
    }
};

const toQueryString = (params?: HttpParams): Record<string, string> | undefined => {
    if (!params) return undefined;

    return Object.fromEntries(Object.entries(params).map(([key, value]) => [key, String(value)]));
};

/**
 * GET a JSON document. Uses the native bridge on Android so we are not bound
 * by CORS, and a normal `fetch` in the browser.
 */
const httpGetJson = async <T>(
    url: string,
    params?: HttpParams,
    headers?: Record<string, string>,
): Promise<null | T> => {
    if (isCapacitorNative()) {
        try {
            const response = await CapacitorHttp.get({
                connectTimeout: TIMEOUT_MS,
                headers,
                params: toQueryString(params),
                readTimeout: TIMEOUT_MS,
                responseType: 'json',
                url,
            });

            if (response.status < 200 || response.status >= 300) {
                return null;
            }

            return parseData<T>(response.data);
        } catch {
            return null;
        }
    }

    const requestUrl = new URL(url);
    const query = toQueryString(params);
    if (query) {
        for (const [key, value] of Object.entries(query)) {
            requestUrl.searchParams.set(key, value);
        }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
        const response = await fetch(requestUrl.toString(), {
            headers,
            signal: controller.signal,
        });

        if (!response.ok) {
            return null;
        }

        return (await response.json()) as T;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
};

const httpGetText = async (url: string, headers?: Record<string, string>) => {
    if (isCapacitorNative()) {
        try {
            const response = await CapacitorHttp.get({
                connectTimeout: TIMEOUT_MS,
                headers,
                readTimeout: TIMEOUT_MS,
                responseType: 'text',
                url,
            });

            if (response.status < 200 || response.status >= 300) {
                return null;
            }

            return typeof response.data === 'string' ? response.data : null;
        } catch {
            return null;
        }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
        const response = await fetch(url, { headers, signal: controller.signal });
        if (!response.ok) {
            return null;
        }

        return await response.text();
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
};

const toLrcLibSearchResponse = (
    song: LrcLibSearchResponse,
): InternetProviderLyricSearchResponse => ({
    artist: song.artistName,
    id: String(song.id),
    isSync: song.syncedLyrics ? true : false,
    name: song.name,
    source: LyricSource.LRCLIB,
});

/** Rank candidates the same way the Electron lyrics provider does. */
const orderSearchResults = (args: {
    params: LyricSearchQuery;
    results: InternetProviderLyricSearchResponse[];
}) => {
    const { params, results } = args;

    if (results.length === 0) {
        return [];
    }

    const options: IFuseOptions<InternetProviderLyricSearchResponse> = {
        fieldNormWeight: 1,
        includeScore: true,
        keys: [
            { getFn: (song) => song.name, name: 'name', weight: 2 },
            { getFn: (song) => song.artist, name: 'artist', weight: 2 },
        ],
        threshold: 0.6,
    };

    const fuse = new Fuse(results, options);

    let searchResults: Array<FuseResult<InternetProviderLyricSearchResponse>>;

    if (params.artist && params.name) {
        const artistFuse = new Fuse(results, {
            includeScore: true,
            keys: [{ getFn: (song) => song.artist, name: 'artist' }],
            threshold: 0.6,
        });

        const nameFuse = new Fuse(results, {
            includeScore: true,
            keys: [{ getFn: (song) => song.name, name: 'name' }],
            threshold: 0.6,
        });

        const artistResults = artistFuse.search(params.artist);
        const nameResults = nameFuse.search(params.name);

        const artistScores = new Map(artistResults.map((r) => [r.item.id, r.score ?? 1]));
        const nameScores = new Map(nameResults.map((r) => [r.item.id, r.score ?? 1]));

        const combinedResults = new Map<string, FuseResult<InternetProviderLyricSearchResponse>>();

        artistResults.forEach((result) => {
            const nameScore = nameScores.get(result.item.id);
            if (nameScore !== undefined) {
                combinedResults.set(result.item.id, {
                    ...result,
                    score: Math.max(result.score ?? 1, nameScore),
                });
            }
        });

        nameResults.forEach((result) => {
            if (!combinedResults.has(result.item.id)) {
                const artistScore = artistScores.get(result.item.id);
                if (artistScore !== undefined) {
                    combinedResults.set(result.item.id, {
                        ...result,
                        score: Math.max(result.score ?? 1, artistScore),
                    });
                }
            }
        });

        searchResults = Array.from(combinedResults.values());
    } else {
        searchResults = fuse.search({
            ...(params.artist && { artist: params.artist }),
            ...(params.name && { name: params.name }),
        });
    }

    return searchResults
        .sort((a, b) => {
            const aIsSync = a.item.isSync === true ? 1 : 0;
            const bIsSync = b.item.isSync === true ? 1 : 0;

            if (aIsSync !== bIsSync) {
                return bIsSync - aIsSync;
            }

            return (a.score || 0) - (b.score || 0);
        })
        .map((result) => ({
            ...result.item,
            score: result.score,
        }));
};

const searchLrcLib = async (params: LyricSearchQuery) => {
    const query = [params.name, params.artist].filter(Boolean).join(' ').trim();
    if (!query) return null;

    const data = await httpGetJson<LrcLibSearchResponse[]>(
        LRCLIB_SEARCH_URL,
        { q: query },
        { 'Lrclib-Client': 'Feishin Web' },
    );

    if (!data) return null;

    return orderSearchResults({ params, results: data.map(toLrcLibSearchResponse) });
};

const searchNetease = async (params: LyricSearchQuery) => {
    const query = [params.artist, params.name].join(' ').trim();
    if (!query) return null;

    const data = await httpGetJson<NetEaseSearchResponse>(NETEASE_SEARCH_URL, {
        limit: 5,
        offset: 0,
        s: query,
        type: 1,
    });

    const songs = data?.result?.songs;
    if (!songs) return null;

    const results: InternetProviderLyricSearchResponse[] = songs.map((song) => ({
        artist: song.artists ? song.artists.map((artist) => artist.name).join(', ') : '',
        id: String(song.id),
        isSync: null,
        name: song.name,
        source: LyricSource.NETEASE,
    }));

    return orderSearchResults({ params, results });
};

const searchGenius = async (params: LyricSearchQuery) => {
    const query = [params.artist, params.name].join(' ').trim();
    if (!query) return null;

    const data = await httpGetJson<GeniusSearchResponse>(
        GENIUS_SEARCH_URL,
        {
            per_page: 5,
            q: query,
        },
        BROWSER_HEADERS,
    );

    const hits = data?.response?.sections?.[0]?.hits?.map((hit) => hit.result);
    if (!hits) return null;

    const results: InternetProviderLyricSearchResponse[] = hits.map((song) => ({
        artist: song.artist_names,
        id: song.url,
        isSync: null,
        name: song.full_title,
        source: LyricSource.GENIUS,
    }));

    return orderSearchResults({ params, results });
};

const searchSimpMusic = async (params: LyricSearchQuery) => {
    if (!params.name) return null;

    const data = await httpGetJson<SimpMusicSearchResponse>(`${SIMPMUSIC_API_URL}/search`, {
        q: params.name,
    });

    if (!data?.data) return null;

    const results: InternetProviderLyricSearchResponse[] = data.data.map((song) => ({
        artist: song.artistName,
        id: song.videoId,
        isSync: song.syncedLyrics ? true : false,
        name: song.songTitle,
        source: LyricSource.SIMPMUSIC,
    }));

    return orderSearchResults({ params, results });
};

const SEARCHERS: Record<
    LyricSource,
    (params: LyricSearchQuery) => Promise<InternetProviderLyricSearchResponse[] | null>
> = {
    [LyricSource.GENIUS]: searchGenius,
    [LyricSource.LRCLIB]: searchLrcLib,
    [LyricSource.NETEASE]: searchNetease,
    [LyricSource.SIMPMUSIC]: searchSimpMusic,
};

const getLrcLibLyrics = async (id: string) => {
    const data = await httpGetJson<LrcLibTrackResponse>(`${LRCLIB_GET_URL}/${id}`, undefined, {
        'Lrclib-Client': 'Feishin Web',
    });

    return data?.syncedLyrics || data?.plainLyrics || null;
};

const getNeteaseLyrics = async (id: string) => {
    const data = await httpGetJson<NetEaseLyricsResponse>(NETEASE_LYRICS_URL, {
        id,
        kv: -1,
        lv: -1,
        tv: -1,
    });

    return data?.lrc?.lyric || null;
};

const getGeniusLyrics = async (url: string) => {
    const html = await httpGetText(url, BROWSER_HEADERS);
    if (!html) return null;

    const normalized = html.split('<br/>').join('\n').split('<br>').join('\n');
    const doc = new DOMParser().parseFromString(normalized, 'text/html');

    const lyricsDiv = doc.querySelector('div.lyrics');
    if (lyricsDiv?.textContent) {
        return lyricsDiv.textContent.trim();
    }

    const sections = Array.from(doc.querySelectorAll('div[data-lyrics-container="true"]'));
    if (sections.length === 0) {
        return null;
    }

    return sections
        .map((section) => {
            section
                .querySelectorAll('[data-exclude-from-selection="true"]')
                .forEach((node) => node.remove());
            return section.textContent ?? '';
        })
        .join('\n')
        .trim();
};

const getSimpMusicLyrics = async (id: string) => {
    const data = await httpGetJson<SimpMusicLyricsResponse>(`${SIMPMUSIC_API_URL}/${id}`);
    const first = data?.data?.[0];
    return first?.syncedLyrics || first?.plainLyric || null;
};

const GETTERS: Record<LyricSource, (id: string) => Promise<null | string>> = {
    [LyricSource.GENIUS]: getGeniusLyrics,
    [LyricSource.LRCLIB]: getLrcLibLyrics,
    [LyricSource.NETEASE]: getNeteaseLyrics,
    [LyricSource.SIMPMUSIC]: getSimpMusicLyrics,
};

const buildSearchParams = (song: QueueSong): LyricSearchQuery => {
    const params: LyricSearchQuery = {
        album: song.album || song.name,
        duration: (song.duration ?? 0) / 1000,
        name: song.name,
    };

    const artist = song.artists?.[0]?.name || song.artistName || song.albumArtistName;
    if (artist) {
        params.artist = artist;
    }

    return params;
};

const searchAllSources = async (params: LyricSearchQuery) => {
    const sources = getEnabledSources();

    const settled = await Promise.all(
        sources.map(async (source) => ({
            results: await SEARCHERS[source](params),
            source,
        })),
    );

    const allResults: InternetProviderLyricSearchResponse[] = [];

    for (const { results } of settled) {
        if (results) {
            allResults.push(...results);
        }
    }

    return allResults;
};

export const searchRemoteLyrics = async (
    params: LyricSearchQuery,
): Promise<Record<LyricSource, InternetProviderLyricSearchResponse[]>> => {
    const empty = {
        [LyricSource.GENIUS]: [],
        [LyricSource.LRCLIB]: [],
        [LyricSource.NETEASE]: [],
        [LyricSource.SIMPMUSIC]: [],
    } as Record<LyricSource, InternetProviderLyricSearchResponse[]>;

    const sources = getEnabledSources();

    const settled = await Promise.all(
        sources.map(async (source) => ({
            results: await SEARCHERS[source](params),
            source,
        })),
    );

    for (const { results, source } of settled) {
        if (results) {
            empty[source] = results;
        }
    }

    return empty;
};

export const getRemoteLyricsBySong = async (
    song: QueueSong,
): Promise<InternetProviderLyricResponse | null> => {
    const params = buildSearchParams(song);
    const allResults = await searchAllSources(params);

    if (allResults.length === 0) {
        return null;
    }

    const ranked = orderSearchResults({ params, results: allResults });
    const bestMatch = ranked[0];

    if (!bestMatch || (bestMatch.score ?? 1) > MATCH_THRESHOLD) {
        return null;
    }

    const lyrics = await GETTERS[bestMatch.source](bestMatch.id);
    if (!lyrics) {
        return null;
    }

    return {
        artist: bestMatch.artist,
        id: bestMatch.id,
        lyrics,
        name: bestMatch.name,
        source: bestMatch.source,
    };
};

export const getRemoteLyricsByRemoteId = async (params: LyricGetQuery): Promise<null | string> => {
    const getter = GETTERS[params.remoteSource];
    if (!getter) {
        return null;
    }

    return getter(params.remoteSongId);
};
