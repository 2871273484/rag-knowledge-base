import { useState } from 'react'
import { App as AntdApp, Button, Form, Input } from 'antd'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { login } from '@/api/auth'
import { AppIcon } from '@/components/AppIcon'
import { AuthShell } from '@/components/AuthShell'
import { useAuthStore } from '@/stores/authStore'

interface LoginFormValues {
    username: string
    password: string
}

export function LoginPage() {
    const { message } = AntdApp.useApp()
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const setAuth = useAuthStore((s) => s.setAuth)
    const [submitting, setSubmitting] = useState(false)
    const back = searchParams.get('back')
    const registerTo = back ? `/register?back=${encodeURIComponent(back)}` : '/register'

    async function onFinish(values: LoginFormValues) {
        setSubmitting(true)
        try {
            const result = await login(values.username, values.password)
            setAuth(result.token, result.user)
            message.success(`欢迎回来，${result.user.displayName}`)
            navigate(back || '/', { replace: true })
        } catch {
            // 拦截器已经弹过 message.error，这里只兜异常防止抛到 UI
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <AuthShell>
            <section className="panel login-card" aria-labelledby="login-title">
                <h2 id="login-title">登录知识库</h2>
                <Form<LoginFormValues>
                    layout="vertical"
                    requiredMark={false}
                    onFinish={onFinish}
                    initialValues={{ username: '', password: '' }}
                >
                    <Form.Item
                        name="username"
                        label="用户名"
                        rules={[{ required: true, message: '请输入用户名' }]}
                    >
                        <Input
                            prefix={<AppIcon icon="solar:user-linear" />}
                            placeholder="请输入用户名"
                            autoComplete="username"
                        />
                    </Form.Item>
                    <Form.Item
                        name="password"
                        label="密码"
                        rules={[{ required: true, message: '请输入密码' }]}
                    >
                        <Input.Password
                            prefix={<AppIcon icon="solar:lock-linear" />}
                            placeholder="请输入密码"
                            autoComplete="current-password"
                        />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" loading={submitting} block>
                        登录
                        <AppIcon icon="solar:arrow-right-linear" size={20} />
                    </Button>
                </Form>
                <p>
                    还没有账号？<Link to={registerTo}>去注册</Link>
                </p>
            </section>
        </AuthShell>
    )
}
