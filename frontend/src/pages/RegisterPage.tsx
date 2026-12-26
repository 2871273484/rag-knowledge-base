import { useState } from 'react'
import { App as AntdApp, Button, Form, Input } from 'antd'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { register } from '@/api/auth'
import { AppIcon } from '@/components/AppIcon'
import { AuthShell } from '@/components/AuthShell'
import { useAuthStore } from '@/stores/authStore'

interface RegisterFormValues {
    username: string
    displayName?: string
    password: string
    confirm: string
}

export function RegisterPage() {
    const { message } = AntdApp.useApp()
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const setAuth = useAuthStore((s) => s.setAuth)
    const [submitting, setSubmitting] = useState(false)
    const back = searchParams.get('back')
    const loginTo = back ? `/login?back=${encodeURIComponent(back)}` : '/login'

    async function onFinish(values: RegisterFormValues) {
        setSubmitting(true)
        try {
            const result = await register(
                values.username,
                values.password,
                values.displayName,
            )
            setAuth(result.token, result.user)
            message.success(`注册好了，${result.user.displayName}`)
            navigate(back || '/', { replace: true })
        } catch {
            // 拦截器已经弹过 message.error，这里只兜异常防止抛到 UI
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <AuthShell>
            <section className="panel login-card" aria-labelledby="register-title">
                <h2 id="register-title">注册账号</h2>
                <Form<RegisterFormValues>
                    layout="vertical"
                    requiredMark={false}
                    onFinish={onFinish}
                    initialValues={{ username: '', displayName: '', password: '', confirm: '' }}
                >
                    <Form.Item
                        name="username"
                        label="用户名"
                        rules={[
                            { required: true, message: '请输入用户名' },
                            { min: 2, message: '至少 2 个字' },
                            { max: 64, message: '最多 64 个字' },
                        ]}
                    >
                        <Input
                            prefix={<AppIcon icon="solar:user-linear" />}
                            placeholder="登录时用这个名字"
                            autoComplete="username"
                        />
                    </Form.Item>
                    <Form.Item
                        name="displayName"
                        label="昵称"
                        rules={[{ max: 128, message: '最多 128 个字' }]}
                    >
                        <Input
                            prefix={<AppIcon icon="solar:user-id-linear" />}
                            placeholder="不填就用用户名"
                            autoComplete="nickname"
                        />
                    </Form.Item>
                    <Form.Item
                        name="password"
                        label="密码"
                        rules={[
                            { required: true, message: '请输入密码' },
                            { min: 4, message: '至少 4 位' },
                        ]}
                    >
                        <Input.Password
                            prefix={<AppIcon icon="solar:lock-linear" />}
                            placeholder="至少 4 位"
                            autoComplete="new-password"
                        />
                    </Form.Item>
                    <Form.Item
                        name="confirm"
                        label="再输一次"
                        dependencies={['password']}
                        rules={[
                            { required: true, message: '请再输一次密码' },
                            ({ getFieldValue }) => ({
                                validator(_, value) {
                                    if (!value || getFieldValue('password') === value) {
                                        return Promise.resolve()
                                    }
                                    return Promise.reject(new Error('两次密码不一样'))
                                },
                            }),
                        ]}
                    >
                        <Input.Password
                            prefix={<AppIcon icon="solar:lock-linear" />}
                            placeholder="和上面保持一致"
                            autoComplete="new-password"
                        />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" loading={submitting} block>
                        注册
                        <AppIcon icon="solar:arrow-right-linear" size={20} />
                    </Button>
                </Form>
                <p>
                    已有账号？<Link to={loginTo}>去登录</Link>
                </p>
            </section>
        </AuthShell>
    )
}
