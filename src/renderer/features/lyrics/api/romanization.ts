import kroman from 'kroman';
import simplePinyin from 'simple-pinyin';

const CJK_RE = /[\u2e80-\u9fff\u3400-\u4dbf\uac00-\ud7af]/u;
const CHINESE_RE = /[\u4e00-\u9fff\u3400-\u4dbf]/u;
const KOREAN_RE = /[\uac00-\ud7af]/u;

/**
 * Detect whether a string contains any CJK characters worth romanizing.
 */
export const containsCJK = (text: null | string | undefined): boolean => {
    if (!text) return false;
    return CJK_RE.test(text);
};

/**
 * Detect whether text is primarily Chinese characters.
 */
export const isChineseText = (text: string): boolean => {
    const cjkChars = text.match(CJK_RE);
    if (!cjkChars) return false;
    const chineseChars = text.match(CHINESE_RE);
    return !!(chineseChars && chineseChars.length >= cjkChars.length / 2);
};

/**
 * Detect whether text is primarily Korean Hangul.
 */
export const isKoreanText = (text: string): boolean => {
    const cjkChars = text.match(CJK_RE);
    if (!cjkChars) return false;
    const koreanChars = text.match(KOREAN_RE);
    return !!(koreanChars && koreanChars.length >= cjkChars.length / 2);
};

/**
 * Convert Chinese text to Hanyu Pinyin (without tones).
 * Returns the original text for non-Chinese segments.
 */
export const convertPinyin = (text: string): string => {
    if (!text || !CHINESE_RE.test(text)) return text;

    try {
        const result = simplePinyin(text, { toneType: 'none' });
        if (!Array.isArray(result)) return text;
        return result.join(' ');
    } catch {
        return text;
    }
};

/**
 * Convert Korean Hangul to romanization (Revised Romanization of Korean).
 * Returns the original text for non-Korean segments.
 */
export const convertKorean = (text: string): string => {
    if (!text || !KOREAN_RE.test(text)) return text;

    try {
        return kroman(text);
    } catch {
        return text;
    }
};
