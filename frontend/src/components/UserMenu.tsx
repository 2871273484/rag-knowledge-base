import { useQueryClient } from '@tanstack/react-query'
import { App as AntdApp, Dropdown } from 'antd'
import { useNavigate } from 'react-router-dom'
import { AppIcon } from '@/components/AppIcon'
import { useAuthStore } from '@/stores/authStore'

export function UserMenu() {
    const { message } = AntdApp.useApp()
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const user = useAuthStore((s) => s.user)
    const logout = useAuthStore((s) => s.logout)

    if (!user) return null

    const handleLogout = () => {
        logout()
        queryClient.clear()
        message.success('已退出登录')
        navigate('/login', { replace: true })
    }

    return (
        <Dropdown
            menu={{
                items: [
                    {
                        key: 'logout',
                        icon: <AppIcon icon="solar:logout-2-linear" size={16} />,
                        label: '退出登录',
                        onClick: handleLogout,
                    },
                ],
            }}
            placement="bottomRight"
        >
            <div className="user-chip">
                <span className="brand-mark" style={{ width: 28, height: 28, borderRadius: 10 }}>
                    <AppIcon icon="solar:user-linear" size={15} />
                </span>
                <span>{user.displayName}</span>
            </div>
        </Dropdown>
    )
}
