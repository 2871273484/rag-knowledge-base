import { THEME_IDS, THEMES } from '@/theme/palettes'
import { useThemeStore } from '@/stores/themeStore'

export function ThemeDots() {
    const theme = useThemeStore((s) => s.theme)
    const setTheme = useThemeStore((s) => s.setTheme)

    return (
        <div className="theme-dots" role="radiogroup" aria-label="主题色">
            {THEME_IDS.map((id) => {
                const item = THEMES[id]
                const active = theme === id
                return (
                    <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        aria-label={item.label}
                        className={active ? 'active' : undefined}
                        style={{ background: item.swatch }}
                        onClick={() => setTheme(id)}
                    />
                )
            })}
        </div>
    )
}
