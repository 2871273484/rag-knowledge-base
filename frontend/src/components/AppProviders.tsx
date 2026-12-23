import { App as AntdApp, ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router-dom'
import { router } from '@/routes'
import { THEMES } from '@/theme/palettes'
import { useThemeStore } from '@/stores/themeStore'

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            retry: 1,
            staleTime: 30_000,
            refetchOnWindowFocus: false,
        },
    },
})

export function AppProviders() {
    const themeId = useThemeStore((s) => s.theme)
    const theme = THEMES[themeId]

    return (
        <ConfigProvider
            locale={zhCN}
            theme={{
                token: {
                    colorPrimary: theme.primary,
                    colorInfo: theme.primary,
                    colorText: '#1b1820',
                    colorTextSecondary: '#8b8496',
                    colorBorder: 'rgba(27, 24, 32, 0.08)',
                    borderRadius: 14,
                    fontFamily: '"Outfit", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif',
                },
                components: {
                    Button: {
                        borderRadius: 999,
                        controlHeight: 40,
                        primaryShadow: 'none',
                    },
                    Layout: {
                        bodyBg: 'transparent',
                        headerBg: 'transparent',
                        siderBg: 'transparent',
                    },
                    Table: {
                        headerBg: 'transparent',
                        rowHoverBg: theme.hover,
                    },
                    Card: {
                        borderRadiusLG: 22,
                    },
                },
            }}
        >
            <AntdApp>
                <QueryClientProvider client={queryClient}>
                    <RouterProvider router={router} />
                </QueryClientProvider>
            </AntdApp>
        </ConfigProvider>
    )
}
