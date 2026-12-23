export type ThemeId = 'rose' | 'mint' | 'teal'

export interface ThemePalette {
    id: ThemeId
    label: string
    swatch: string
    accent: string
    accentDeep: string
    accentSoft: string
    primary: string
    wash: string
    bg: string
    bgTop: string
    bgMid: string
    bgBottom: string
    shadow: string
    hover: string
    cardTint: string
}

export const THEME_IDS: ThemeId[] = ['rose', 'mint', 'teal']

export const THEMES: Record<ThemeId, ThemePalette> = {
    rose: {
        id: 'rose',
        label: '暖粉',
        swatch: '#e7a0a6',
        accent: '#d47880',
        accentDeep: '#b45c64',
        accentSoft: 'rgba(212, 120, 128, 0.16)',
        primary: '#c96d75',
        wash: 'rgba(255, 196, 200, 0.55)',
        bg: '#f8f1f2',
        bgTop: '#fbf6f6',
        bgMid: '#f6eeee',
        bgBottom: '#faf4f5',
        shadow: 'rgba(140, 80, 88, 0.1)',
        hover: 'rgba(212, 120, 128, 0.08)',
        cardTint: 'rgba(252, 240, 241, 0.9)',
    },
    mint: {
        id: 'mint',
        label: '薄荷绿',
        swatch: '#8fd4b4',
        accent: '#4eaa82',
        accentDeep: '#2f8664',
        accentSoft: 'rgba(78, 170, 130, 0.16)',
        primary: '#3f9a74',
        wash: 'rgba(176, 230, 206, 0.55)',
        bg: '#f1f7f4',
        bgTop: '#f6fbf8',
        bgMid: '#eef6f2',
        bgBottom: '#f5faf7',
        shadow: 'rgba(48, 110, 84, 0.1)',
        hover: 'rgba(78, 170, 130, 0.08)',
        cardTint: 'rgba(236, 247, 241, 0.9)',
    },
    teal: {
        id: 'teal',
        label: '湖蓝',
        swatch: '#7ec4ce',
        accent: '#3f9aab',
        accentDeep: '#2b7c8c',
        accentSoft: 'rgba(63, 154, 171, 0.16)',
        primary: '#348a9a',
        wash: 'rgba(168, 220, 230, 0.55)',
        bg: '#f1f6f8',
        bgTop: '#f6fafb',
        bgMid: '#eef5f7',
        bgBottom: '#f4f9fa',
        shadow: 'rgba(48, 100, 112, 0.1)',
        hover: 'rgba(63, 154, 171, 0.08)',
        cardTint: 'rgba(236, 245, 247, 0.9)',
    },
}

export const THEME_STORAGE_KEY = 'rag-kb.theme'

export function isThemeId(value: string | null): value is ThemeId {
    return value === 'rose' || value === 'mint' || value === 'teal'
}

export function readStoredTheme(): ThemeId {
    const raw = localStorage.getItem(THEME_STORAGE_KEY)
    return isThemeId(raw) ? raw : 'rose'
}

export function applyTheme(id: ThemeId) {
    const theme = THEMES[id]
    const root = document.documentElement
    root.dataset.theme = id
    root.style.setProperty('--accent', theme.accent)
    root.style.setProperty('--accent-deep', theme.accentDeep)
    root.style.setProperty('--accent-soft', theme.accentSoft)
    root.style.setProperty('--wash', theme.wash)
    root.style.setProperty('--bg', theme.bg)
    root.style.setProperty('--bg-top', theme.bgTop)
    root.style.setProperty('--bg-mid', theme.bgMid)
    root.style.setProperty('--bg-bottom', theme.bgBottom)
    root.style.setProperty('--shadow', `0 22px 60px ${theme.shadow}`)
    root.style.setProperty('--hover', theme.hover)
    root.style.setProperty('--card-tint', theme.cardTint)
}
