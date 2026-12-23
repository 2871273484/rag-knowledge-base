import { useState } from 'react'
import { App as AntdApp, Button, Form, Input } from 'antd'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { login } from '@/api/auth'
import { AppIcon } from '@/components/AppIcon'
import { ThemeDots } from '@/components/ThemeDots'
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

    async function onFinish(values: LoginFormValues) {
        setSubmitting(true)
        try {
            const result = await login(values.username, values.password)
            setAuth(result.token, result.user)
            message.success(`欢迎回来，${result.user.displayName}`)
            navigate(searchParams.get('back') || '/', { replace: true })
        } catch {
            // 拦截器已经弹过 message.error，这里只兜异常防止抛到 UI
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className="login-shell">
            <div className="login-theme">
                <ThemeDots />
            </div>
            <section className="login-hero">
                <div>
                    <div className="page-kicker login-kicker">
                        企业级RAG知识库
                    </div>
                    <h1>
                        把问题，
                        <br />
                        交给知识库。
                    </h1>
                    <p>文档先入库。提问后，答案带着出处回来。</p>
                </div>
                <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: 13 }}>先登录，再提问。</div>
            </section>
            <section className="login-panel">
                <div className="panel login-card">
                    <h2>进来坐会儿</h2>
                    <p className="page-hint">默认账号 admin / admin</p>
                    <Form<LoginFormValues>
                        layout="vertical"
                        onFinish={onFinish}
                        initialValues={{ username: '', password: '' }}
                        autoComplete="off"
                    >
                        <Form.Item
                            name="username"
                            label="用户名"
                            rules={[{ required: true, message: '请输入用户名' }]}
                        >
                            <Input
                                prefix={<AppIcon icon="solar:user-linear" size={16} />}
                                placeholder="用户名"
                                autoFocus
                            />
                        </Form.Item>
                        <Form.Item
                            name="password"
                            label="密码"
                            rules={[{ required: true, message: '请输入密码' }]}
                        >
                            <Input.Password
                                prefix={<AppIcon icon="solar:lock-linear" size={16} />}
                                placeholder="密码"
                            />
                        </Form.Item>
                        <Form.Item style={{ marginBottom: 8 }}>
                            <Button type="primary" htmlType="submit" loading={submitting} block>
                                登录
                            </Button>
                        </Form.Item>
                    </Form>
                </div>
            </section>
        </div>
    )
}
