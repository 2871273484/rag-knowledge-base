import type { ReactNode } from 'react'
import { AppIcon } from '@/components/AppIcon'
import { ThemeDots } from '@/components/ThemeDots'

export function AuthShell({ children }: { children: ReactNode }) {
    return (
        <div className="login-shell">
            <header className="login-topbar">
                <div className="brand">
                    <span className="brand-mark">
                        <AppIcon icon="solar:notebook-linear" size={18} />
                    </span>
                    <span className="brand-name">
                        <strong>企业级RAG知识库</strong>
                    </span>
                </div>
                <ThemeDots />
            </header>
            <main className="login-stage">
                <section className="login-intro">
                    <h1>
                        查资料，<span>直接问</span>。
                    </h1>
                    <p>答案带引用，点开就能读原文。</p>
                    <figure className="login-example" aria-label="问答示例">
                        <figcaption>
                            <AppIcon icon="solar:chat-round-dots-linear" size={20} />
                            高铁票按什么标准报销？
                        </figcaption>
                        <div className="login-paper">
                            <div className="login-paper-title">
                                <AppIcon icon="solar:document-text-linear" size={22} />
                                差旅管理办法
                                <small>示例文档</small>
                            </div>
                            <div className="login-paper-lines" aria-hidden="true" />
                            <mark>高铁票按二等座标准报销。</mark>
                            <div className="login-paper-lines" aria-hidden="true" />
                        </div>
                    </figure>
                </section>
                {children}
            </main>
        </div>
    )
}
