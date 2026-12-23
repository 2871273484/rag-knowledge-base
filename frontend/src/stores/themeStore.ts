import { create } from 'zustand'
import {
    applyTheme,
    readStoredTheme,
    THEME_STORAGE_KEY,
    type ThemeId,
} from '@/theme/palettes'

interface ThemeState {
    theme: ThemeId
    setTheme: (theme: ThemeId) => void
    hydrate: () => void
}

export const useThemeStore = create<ThemeState>((set) => ({
    theme: 'rose',

    setTheme: (theme) => {
        localStorage.setItem(THEME_STORAGE_KEY, theme)
        applyTheme(theme)
        set({ theme })
    },

    hydrate: () => {
        const theme = readStoredTheme()
        applyTheme(theme)
        set({ theme })
    },
}))
