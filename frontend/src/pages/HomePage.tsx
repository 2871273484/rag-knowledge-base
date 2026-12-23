import { Link, useNavigate } from 'react-router-dom'
import { App, Dropdown } from 'antd'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { MenuProps } from 'antd'
import {
    deleteDocument,
    healthApp,
    healthCos,
    healthDb,
    listDocuments,
    retryDocument,
} from '@/client/sdk.gen'
import type { DocumentRead, HealthStatus } from '@/client/types.gen'
import { AppIcon } from '@/components/AppIcon'
import { useAuthStore } from '@/stores/authStore'
import { buildDocumentFileUrl } from '@/utils/documentFile'
import { getStatusLabel } from '@/utils/documentStatus'

const DELETABLE_STATUSES: ReadonlySet<DocumentRead['status']> = new Set([
    'ready',
    'failed',
    'uploading',
])

function tone(status: HealthStatus['status'] | undefined): 'ok' | 'warn' | 'bad' {
    if (status === 'ok') return 'ok'
    if (status === 'not_configured') return 'warn'
    return 'bad'
}

function label(status: HealthStatus['status'] | undefined): string {
    if (status === 'ok') return '正常'
    if (status === 'not_configured') return '未配置'
    if (status === 'error') return '异常'
    return '检查中'
}

function downloadDoc(id: string) {
    const link = document.createElement('a')
    link.href = buildDocumentFileUrl(id, { download: true })
    link.target = '_blank'
    link.rel = 'noreferrer'
    link.click()
}

export function HomePage() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const { message, modal } = App.useApp()
    const isAdmin = useAuthStore((s) => Boolean(s.user?.isAdmin))

    const appQuery = useQuery({
        queryKey: ['health', 'app'],
        queryFn: async () => (await healthApp()).data,
    })
    const dbQuery = useQuery({
        queryKey: ['health', 'db'],
        queryFn: async () => (await healthDb()).data,
    })
    const cosQuery = useQuery({
        queryKey: ['health', 'cos'],
        queryFn: async () => (await healthCos()).data,
    })
    const docsQuery = useQuery({
        queryKey: ['documents', 'home'],
        queryFn: async () => {
            const res = await listDocuments({ query: { page: 1, page_size: 100 } })
            return res.data!
        },
    })

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            await deleteDocument({ path: { document_id: id } })
            return id
        },
        onSuccess: () => {
            message.success('文档已删除')
            queryClient.invalidateQueries({ queryKey: ['documents'] })
        },
    })

    const retryMutation = useMutation({
        mutationFn: async (id: string) => {
            const res = await retryDocument({ path: { document_id: id } })
            return res.data!
        },
        onSuccess: () => {
            message.success('已重新提交解析')
            queryClient.invalidateQueries({ queryKey: ['documents'] })
        },
    })

    const checks = [
        { name: '后端', query: appQuery },
        { name: '数据库', query: dbQuery },
        { name: '对象存储', query: cosQuery },
    ]
    const readyCount = checks.filter((item) => item.query.data?.status === 'ok').length
    const allReady = readyCount === checks.length

    function rowMenu(doc: DocumentRead): MenuProps['items'] {
        const items: MenuProps['items'] = [
            {
                key: 'open',
                label: '查看详情',
                onClick: () => navigate(`/documents/${doc.id}`),
            },
            {
                key: 'download',
                label: '下载',
                onClick: () => downloadDoc(doc.id),
            },
        ]
        if (isAdmin && doc.status === 'failed') {
            items.push({
                key: 'retry',
                label: '重新解析',
                onClick: () => retryMutation.mutate(doc.id),
            })
        }
        if (isAdmin) {
            const canDelete = DELETABLE_STATUSES.has(doc.status)
            items.push({
                key: 'delete',
                label: canDelete ? '删除' : '处理中，不能删',
                danger: true,
                disabled: !canDelete,
                onClick: () => {
                    if (!canDelete) return
                    modal.confirm({
                        title: `删除 ${doc.name}？`,
                        content: '内容和原文件会一起删掉。',
                        okText: '删除',
                        okButtonProps: { danger: true },
                        cancelText: '取消',
                        onOk: () => deleteMutation.mutateAsync(doc.id),
                    })
                },
            })
        }
        return items
    }

    return (
        <div className="home-page">
            <section className="home-stage">
                <article className="dark-card">
                    <div>
                        <div className="dark-card-kicker">当前状态</div>
                        <h2>{allReady ? '就绪' : `${readyCount}/3`}</h2>
                        <p>{allReady ? '三条链路都通了，可以提问。' : '还有服务没起来，先看右侧。'}</p>
                    </div>
                    <div className="dark-actions">
                        <Link to="/chat" className="solid-btn">
                            <AppIcon icon="solar:chat-round-linear" size={16} />
                            去提问
                        </Link>
                        <Link to="/documents" className="ghost-btn">
                            <AppIcon icon="solar:folder-linear" size={16} />
                            看文档
                        </Link>
                    </div>
                </article>

                <article className="light-card">
                    <div className="light-card-kicker">链路检查</div>
                    <div className="metric-row">
                        <strong>{readyCount}</strong>
                        <span>/ 3 正常</span>
                    </div>
                    <div className="status-list">
                        {checks.map((item) => (
                            <div className="status-item" key={item.name}>
                                <span>
                                    <i className={`status-dot ${tone(item.query.data?.status)}`} />
                                    {item.name}
                                </span>
                                <span>{item.query.isLoading ? '检查中' : label(item.query.data?.status)}</span>
                            </div>
                        ))}
                    </div>
                </article>
            </section>

            <section className="home-recent">
                <div className="section-head">
                    <h2>最近入库</h2>
                    <Link to="/documents">全部文档</Link>
                </div>
                <div className="panel panel-pad home-recent-panel">
                    {(docsQuery.data?.items ?? []).length === 0 ? (
                        <p className="page-hint">还没有文档。先去上传一份。</p>
                    ) : (
                        <div className="status-list">
                            {(docsQuery.data?.items ?? []).map((doc) => (
                                <div className="status-item recent-item" key={doc.id}>
                                    <Link className="recent-name" to={`/documents/${doc.id}`}>
                                        {doc.name}
                                    </Link>
                                    <span className="recent-side">
                                        <span>{getStatusLabel(doc.status)}</span>
                                        <Dropdown
                                            trigger={['click']}
                                            placement="bottomRight"
                                            menu={{ items: rowMenu(doc) }}
                                        >
                                            <button
                                                type="button"
                                                className="row-more"
                                                aria-label={`${doc.name} 的操作`}
                                            >
                                                <AppIcon icon="solar:menu-dots-bold" size={18} />
                                            </button>
                                        </Dropdown>
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>
        </div>
    )
}
