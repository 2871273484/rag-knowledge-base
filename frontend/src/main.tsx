import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AppProviders } from '@/components/AppProviders'
import 'antd/dist/reset.css'
import '@/styles/app.css'
import '@/api/client'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'

useAuthStore.getState().hydrate()
useThemeStore.getState().hydrate()

const root = document.getElementById('root')
if (!root) throw new Error('root element not found')

createRoot(root).render(
    <StrictMode>
        <AppProviders />
    </StrictMode>,
)
