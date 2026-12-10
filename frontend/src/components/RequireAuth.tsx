import { useEffect } from 'react'
import { Spin } from 'antd'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { fetchCurrentUser } from '@/api/auth'
import { currentUserKey } from '@/api/queryKeys'
import { useAuthStore } from '@/stores/authStore'

export function RequireAuth() {
    const location = useLocation()
    const ready = useAuthStore((s) => s.ready)
    const token = useAuthStore((s) => s.token)
    const user = useAuthStore((s) => s.user)
    const setUser = useAuthStore((s) => s.setUser)

    const meQuery = useQuery({
        queryKey: currentUserKey,
        queryFn: fetchCurrentUser,
        enabled: ready && Boolean(token),
        staleTime: 60_000,
        retry: false,
    })

    useEffect(() => {
        if (meQuery.data) {
            setUser(meQuery.data)
        }
    }, [meQuery.data, setUser])

    if (!ready) {
        return (
            <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
                <Spin />
            </div>
        )
    }

    if (!token) {
        const back = encodeURIComponent(location.pathname + location.search)
        return <Navigate to={`/login?back=${back}`} replace />
    }

    // 有 token 时先等 /me，避免 localStorage 里过期的 isAdmin 误开管理菜单
    if (meQuery.isPending) {
        return (
            <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
                <Spin />
            </div>
        )
    }

    if (meQuery.isError && !user) {
        const back = encodeURIComponent(location.pathname + location.search)
        return <Navigate to={`/login?back=${back}`} replace />
    }

    return <Outlet />
}
