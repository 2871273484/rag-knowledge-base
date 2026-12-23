import { Icon } from '@iconify/react'

interface AppIconProps {
    icon: string
    size?: number
    className?: string
}

export function AppIcon({ icon, size = 18, className }: AppIconProps) {
    return <Icon icon={icon} width={size} height={size} className={className} />
}
