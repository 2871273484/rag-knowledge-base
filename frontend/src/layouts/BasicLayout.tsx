import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { AppIcon } from '@/components/AppIcon'
import { ThemeDots } from '@/components/ThemeDots'
import { UserMenu } from '@/components/UserMenu'
import { useAuthStore } from '@/stores/authStore'

type NavItem = {
    to: string
    label: string
    icon: string
    end?: boolean
}

const baseNav: NavItem[] = [
    { to: '/', label: '首页概览', icon: 'solar:home-2-linear', end: true },
    { to: '/documents', label: '文档管理', icon: 'solar:folder-linear' },
    { to: '/chat', label: '知识问答', icon: 'solar:chat-round-linear' },
]

const adminNav: NavItem[] = [
    { to: '/evaluation', label: '评测分析', icon: 'solar:chart-linear' },
    { to: '/users', label: '用户管理', icon: 'solar:users-group-rounded-linear' },
    { to: '/roles', label: '角色管理', icon: 'solar:shield-check-linear' },
]

export function BasicLayout() {
    const isAdmin = useAuthStore((s) => Boolean(s.user?.isAdmin))
    const [open, setOpen] = useState(false)
    const items = isAdmin ? [...baseNav, ...adminNav] : baseNav

    return (
        <div className="app-shell">
            <header className="app-topbar">
                <NavLink to="/" className="brand">
                    <span className="brand-mark">
                        <AppIcon icon="solar:notebook-linear" size={18} />
                    </span>
                    <span className="brand-name">
                        <strong>企业级RAG知识库</strong>
                    </span>
                </NavLink>
                <div className="topbar-actions">
                    <ThemeDots />
                    <UserMenu />
                    <button
                        type="button"
                        className="nav-toggle"
                        aria-label="打开导航"
                        onClick={() => setOpen((v) => !v)}
                    >
                        <AppIcon icon={open ? 'solar:close-circle-linear' : 'solar:hamburger-menu-linear'} />
                    </button>
                </div>
                <nav className={`nav-pills${open ? ' open' : ''}`}>
                    {items.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            className={({ isActive }) => (isActive ? 'active' : undefined)}
                            onClick={() => setOpen(false)}
                        >
                            <AppIcon icon={item.icon} size={16} />
                            {item.label}
                        </NavLink>
                    ))}
                </nav>
            </header>
            <main className="app-main">
                <Outlet />
            </main>
        </div>
    )
}
