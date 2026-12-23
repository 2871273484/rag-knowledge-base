import { useEffect, useMemo, useRef, useState, type ChangeEventHandler } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
    Alert,
    Button,
    Card,
    Descriptions,
    Progress,
    Empty,
    Form,
    List,
    Modal,
    Pagination,
    Popconfirm,
    Skeleton,
    Space,
    Statistic,
    Tag,
    Typography,
    message,
} from 'antd'
import {
    ArrowLeftOutlined,
    CloudUploadOutlined,
    DeleteOutlined,
    DownloadOutlined,
    EyeOutlined,
    RedoOutlined,
} from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import {
    deleteDocument,
    getDocument,
    getDocumentChunk,
    listDocumentChunks,
    retryDocument,
    updateDocumentPermissionTags,
} from '@/client/sdk.gen'
import { PermissionTagsField } from '@/components/PermissionTagsField'
import { useAuthStore } from '@/stores/authStore'
import { client } from '@/client/client.gen'
import { formDataBodySerializer } from '@/client/client'
import type {
    DocumentChunkDetail,
    DocumentChunkRead,
    DocumentRead,
    IngestionTaskRead,
} from '@/client/types.gen'
import {
    getStatusColor,
    getStatusLabel,
    isTerminalStatus,
} from '@/utils/documentStatus'
import {
    buildDocumentFileUrl,
    canPreviewInline,
    isHtmlMime,
    isMarkdownMime,
    isPdfMime,
} from '@/utils/documentFile'

import remarkGfm from 'remark-gfm'
import { gfmComponents } from '@/components/markdownComponents'


const { Text, Paragraph } = Typography

const CHUNK_PAGE_SIZE = 20

const DELETABLE_STATUSES: ReadonlySet<DocumentRead['status']> = new Set([
    'ready',
    'failed',
    'uploading',
])

// ================= 工具函数 =================

function formatSize(size: number): string {
    if (size < 1024) return `${size} B`
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
    return `${(size / 1024 / 1024).toFixed(2)} MB`
}

// ================= 子组件 =================

function PreviewArea({ mimeType, previewUrl }: { mimeType: string; previewUrl: string }) {
    if (isPdfMime(mimeType) || isHtmlMime(mimeType)) {
        return (
            <iframe
                title="document-preview"
                src={previewUrl}
                style={{ width: '100%', height: 600, border: '1px solid #f0f0f0' }}
            />
        )
    }
    if (isMarkdownMime(mimeType)) {
        return <MarkdownPreview url={previewUrl} />
    }
    return (
        <Alert
            type="info"
            showIcon
            message="该格式不支持内联预览"
            description="DOCX 等富文本格式请下载后用本地编辑器查看。"
        />
    )
}

function MarkdownPreview({ url }: { url: string }) {
    const [content, setContent] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        let cancelled = false
        setContent(null)
        setError(null)
        const token = useAuthStore.getState().token
        fetch(url, {
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
            .then(async (r) => {
                if (!r.ok) throw new Error(`${r.status} ${r.statusText}`)
                return r.text()
            })
            .then((text) => {
                if (!cancelled) setContent(text)
            })
            .catch((e: Error) => {
                if (!cancelled) setError(e.message)
            })
        return () => {
            cancelled = true
        }
    }, [url])

    if (error) return <Alert type="error" message="加载 Markdown 失败" description={error} />
    if (content === null) return <Skeleton active />
    return (
        <div style={{ padding: 16, maxHeight: 600, overflow: 'auto' }}>
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={gfmComponents}>
                {content}
            </ReactMarkdown>
        </div>
    )
}

interface ChunksQueryResult {
    isLoading: boolean
    data:
        | {
        items: DocumentChunkRead[]
        total: number
        stats?:
            | {
            total: number
            avg_length: number
            min_length: number
            max_length: number
        }
            | null
    }
        | undefined
}

function ChunksSection({
                           docStatus,
                           chunksQuery,
                           page,
                           onPageChange,
                           onPickChunk,
                       }: {
    docStatus: DocumentRead['status']
    chunksQuery: ChunksQueryResult
    page: number
    onPageChange: (p: number) => void
    onPickChunk: (id: string) => void
}) {
    if (docStatus !== 'ready') {
        return <Empty description="等待入库完成后展示切分结果" />
    }
    if (chunksQuery.isLoading || !chunksQuery.data) {
        return <Skeleton active />
    }

    const { items, total, stats } = chunksQuery.data
    if (total === 0) {
        return <Empty description="没有 chunk" />
    }

    return (
        <>
            {stats ? (
                <Space size="large" style={{ marginBottom: 16 }} wrap>
                    <Statistic title="切片总数" value={stats.total} />
                    <Statistic title="平均字符数" value={stats.avg_length} />
                    <Statistic title="最短" value={stats.min_length} />
                    <Statistic title="最长" value={stats.max_length} />
                </Space>
            ) : null}

            <List<DocumentChunkRead>
                dataSource={items}
                bordered
                renderItem={(chunk) => (
                    <List.Item
                        style={{ cursor: 'pointer' }}
                        onClick={() => onPickChunk(chunk.id)}
                    >
                        <List.Item.Meta
                            title={
                                <Space wrap>
                                    <Text strong>#{chunk.chunk_index}</Text>
                                    {chunk.page_no != null ? <Tag color="blue">第 {chunk.page_no} 页</Tag> : null}
                                    {chunk.section_path ? (
                                        <Text type="secondary" ellipsis style={{ maxWidth: 320 }}>
                                            {chunk.section_path}
                                        </Text>
                                    ) : null}
                                    <Tag>字符数 {chunk.char_count}</Tag>
                                    <Text type="secondary" code>{chunk.chunk_hash.slice(0, 8)}</Text>
                                </Space>
                            }
                            description={
                                <Paragraph type="secondary" style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>
                                    {chunk.content_excerpt}
                                </Paragraph>
                            }
                        />
                    </List.Item>
                )}
            />

            <Pagination
                style={{ marginTop: 16, textAlign: 'right' }}
                align="end"
                current={page}
                pageSize={CHUNK_PAGE_SIZE}
                total={total}
                showSizeChanger={false}
                onChange={onPageChange}
            />
        </>
    )
}

function ChunkDetailBody({ chunk }: { chunk: DocumentChunkDetail }) {
    return (
        <>
            <Space wrap style={{ marginBottom: 12 }}>
                <Text strong>#{chunk.chunk_index}</Text>
                {chunk.page_no != null ? <Tag color="blue">第 {chunk.page_no} 页</Tag> : null}
                <Tag>字符数 {chunk.char_count}</Tag>
                <Text type="secondary" code>{chunk.chunk_hash}</Text>
            </Space>
            {chunk.section_path ? <Paragraph type="secondary">{chunk.section_path}</Paragraph> : null}
            <pre
                style={{
                    background: '#fafafa',
                    border: '1px solid #f0f0f0',
                    padding: 12,
                    maxHeight: 480,
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                }}
            >
        {chunk.content}
      </pre>
        </>
    )
}

const TASK_TYPE_LABEL: Record<IngestionTaskRead['task_type'], string> = {
    ingest: '首次入库',
    reindex: '增量重建',
}

const TASK_STATUS_COLOR: Record<IngestionTaskRead['status'], string> = {
    pending: 'default',
    running: 'processing',
    success: 'success',
    failed: 'error',
}

const TASK_STATUS_LABEL: Record<IngestionTaskRead['status'], string> = {
    pending: '排队中',
    running: '执行中',
    success: '已完成',
    failed: '失败',
}

function IngestionTaskCard({ task }: { task: IngestionTaskRead }) {
    const percent =
        task.progress_total > 0
            ? Math.min(100, Math.round((task.progress_done / task.progress_total) * 100))
            : 0
    return (
        <Card title="最近一次入库任务" style={{ marginBottom: 24 }}>
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <Space wrap>
                    <Tag>{TASK_TYPE_LABEL[task.task_type]}</Tag>
                    <Tag color={TASK_STATUS_COLOR[task.status]}>{TASK_STATUS_LABEL[task.status]}</Tag>
                    <Text type="secondary">
                        创建于 {new Date(task.created_at).toLocaleString('zh-CN')}
                    </Text>
                </Space>
                <Progress
                    percent={percent}
                    status={
                        task.status === 'failed'
                            ? 'exception'
                            : task.status === 'success'
                              ? 'success'
                              : 'active'
                    }
                    format={() =>
                        task.progress_total > 0
                            ? `${task.progress_done} / ${task.progress_total}`
                            : task.status === 'success'
                              ? '完成'
                              : '等待中'
                    }
                />
                {task.error_message ? (
                    <Alert type="error" showIcon message="任务失败" description={task.error_message} />
                ) : null}
            </Space>
        </Card>
    )
}

async function reindexDocument(documentId: string, file: File): Promise<DocumentRead> {
    const result = await client.post({
        ...formDataBodySerializer,
        url: '/api/documents/{document_id}/reindex',
        path: { document_id: documentId },
        body: { file },
        headers: { 'Content-Type': null },
    })
    return result.data as DocumentRead
}

// ================= 主页面 =================

export function DocumentDetailPage() {
    const { id = '' } = useParams<{ id: string }>()
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const isAdmin = useAuthStore((s) => Boolean(s.user?.isAdmin))

    const [chunkPage, setChunkPage] = useState(1)
    const [activeChunkId, setActiveChunkId] = useState<string | null>(null)
    const [tagsModalOpen, setTagsModalOpen] = useState(false)
    const [tagsForm] = Form.useForm<{ permission_tags: string[] }>()
    const reindexInputRef = useRef<HTMLInputElement>(null)

    const docQuery = useQuery({
        queryKey: ['documents', 'detail', id],
        queryFn: async () => {
            const res = await getDocument({ path: { document_id: id } })
            return res.data!
        },
        enabled: !!id,
        refetchInterval: (q) => {
            const data = q.state.data
            if (!data) return false
            return isTerminalStatus(data.status) ? false : 3000
        },
    })

    const doc = docQuery.data

    const chunksQuery = useQuery({
        queryKey: ['documents', 'detail', id, 'chunks', chunkPage],
        queryFn: async () => {
            const res = await listDocumentChunks({
                path: { document_id: id },
                query: { page: chunkPage, page_size: CHUNK_PAGE_SIZE },
            })
            return res.data!
        },
        enabled: !!id && doc?.status === 'ready',
    }) as ChunksQueryResult

    const chunkDetailQuery = useQuery({
        queryKey: ['documents', 'detail', id, 'chunk', activeChunkId],
        queryFn: async () => {
            const res = await getDocumentChunk({
                path: { document_id: id, chunk_id: activeChunkId! },
            })
            return res.data!
        },
        enabled: !!activeChunkId,
    })

    const reindexMutation = useMutation({
        mutationFn: async (file: File) => reindexDocument(id, file),
        onSuccess: () => {
            message.success('已提交重新索引，正在解析与增量更新')
            queryClient.invalidateQueries({ queryKey: ['documents'] })
        },
    })

    const onPickReindexFile: ChangeEventHandler<HTMLInputElement> = (event) => {
        const file = event.target.files?.[0]
        if (file) {
            reindexMutation.mutate(file)
        }
        event.target.value = ''
    }

    const retryMutation = useMutation({
        mutationFn: async () => {
            const res = await retryDocument({ path: { document_id: id } })
            return res.data!
        },
        onSuccess: () => {
            message.success('已重新提交解析')
            queryClient.invalidateQueries({ queryKey: ['documents'] })
        },
    })

    const deleteMutation = useMutation({
        mutationFn: async () => {
            await deleteDocument({ path: { document_id: id } })
        },
        onSuccess: () => {
            message.success('文档已删除')
            queryClient.invalidateQueries({ queryKey: ['documents'] })
            navigate('/documents')
        },
    })

    const tagsMutation = useMutation({
        mutationFn: async (permission_tags: string[]) => {
            const res = await updateDocumentPermissionTags({
                path: { document_id: id },
                body: { permission_tags },
            })
            return res.data!
        },
        onSuccess: () => {
            message.success('权限标签已更新')
            queryClient.invalidateQueries({ queryKey: ['documents'] })
            setTagsModalOpen(false)
        },
    })

    const previewUrl = useMemo(() => buildDocumentFileUrl(id, { download: false }), [id])
    const downloadUrl = useMemo(() => buildDocumentFileUrl(id, { download: true }), [id])

    if (docQuery.isLoading) return <div className="panel panel-pad"><Skeleton active /></div>
    if (!doc) return null

    const canDelete = DELETABLE_STATUSES.has(doc.status)
    const canRetry = doc.status === 'failed'
    const supportsInlinePreview = canPreviewInline(doc.mime_type)
    const tags = doc.permission_tags ?? []

    return (
        <div>
            <div className="panel panel-pad">
            <Space style={{ marginBottom: 16 }} wrap>
                <Link to="/documents">
                    <Button icon={<ArrowLeftOutlined />}>返回列表</Button>
                </Link>
                <Button icon={<DownloadOutlined />} href={downloadUrl} target="_blank" rel="noreferrer">
                    下载
                </Button>
                {supportsInlinePreview ? (
                    <Button icon={<EyeOutlined />} href={previewUrl} target="_blank" rel="noreferrer">
                        新窗口打开
                    </Button>
                ) : null}
                {isAdmin ? (
                    <>
                        <input
                            ref={reindexInputRef}
                            type="file"
                            accept=".pdf,.docx,.md,.markdown,.html,.htm"
                            style={{ display: 'none' }}
                            onChange={onPickReindexFile}
                        />
                        <Button
                            icon={<CloudUploadOutlined />}
                            disabled={!isTerminalStatus(doc.status)}
                            loading={reindexMutation.isPending}
                            onClick={() => reindexInputRef.current?.click()}
                        >
                            上传新版本
                        </Button>
                    </>
                ) : null}
                {isAdmin && canRetry ? (
                    <Button
                        icon={<RedoOutlined />}
                        loading={retryMutation.isPending}
                        onClick={() => retryMutation.mutate()}
                    >
                        重试解析
                    </Button>
                ) : null}
                {isAdmin ? (
                    <Button
                        onClick={() => {
                            tagsForm.setFieldsValue({ permission_tags: tags })
                            setTagsModalOpen(true)
                        }}
                    >
                        编辑权限标签
                    </Button>
                ) : null}
                {isAdmin ? (
                    <Popconfirm
                        title="确认删除该文档？"
                        description="将同时删除文档内容、所有切片以及云端原文件，无法恢复。"
                        okText="删除"
                        okButtonProps={{ danger: true }}
                        cancelText="取消"
                        disabled={!canDelete}
                        onConfirm={() => deleteMutation.mutate()}
                    >
                        <Button
                            danger
                            icon={<DeleteOutlined />}
                            disabled={!canDelete}
                            loading={deleteMutation.isPending}
                        >
                            删除
                        </Button>
                    </Popconfirm>
                ) : null}
            </Space>

            <h2 className="detail-title">{doc.name}</h2>
            <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
                {doc.mime_type}
            </Text>

            {doc.status === 'failed' && doc.error_message ? (
                <Alert
                    type="error"
                    message="入库失败"
                    description={doc.error_message}
                    showIcon
                    style={{ marginBottom: 16 }}
                />
            ) : null}

            <Descriptions bordered column={1} size="middle" style={{ marginBottom: 24 }}>
                <Descriptions.Item label="状态">
                    <Tag color={getStatusColor(doc.status)}>{getStatusLabel(doc.status)}</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="版本">
                    <Tag color="purple">v{doc.version ?? 1}</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="ID">{doc.id}</Descriptions.Item>
                <Descriptions.Item label="文件 hash">{doc.file_hash}</Descriptions.Item>
                <Descriptions.Item label="MIME 类型">{doc.mime_type}</Descriptions.Item>
                <Descriptions.Item label="大小">{formatSize(doc.size)}</Descriptions.Item>
                <Descriptions.Item label="权限标签">
                    {tags.length === 0 ? (
                        <Tag>公开</Tag>
                    ) : (
                        <Space size={4} wrap>
                            {tags.map((t) => (
                                <Tag color={t === '*' ? 'gold' : 'blue'} key={t}>
                                    {t}
                                </Tag>
                            ))}
                        </Space>
                    )}
                </Descriptions.Item>
                <Descriptions.Item label="上传时间">
                    {new Date(doc.created_at).toLocaleString('zh-CN')}
                </Descriptions.Item>
                <Descriptions.Item label="更新时间">
                    {new Date(doc.updated_at).toLocaleString('zh-CN')}
                </Descriptions.Item>
            </Descriptions>

            {doc.latest_task ? <IngestionTaskCard task={doc.latest_task} /> : null}

            <Card title="原文预览" style={{ marginBottom: 24 }}>
                <PreviewArea mimeType={doc.mime_type} previewUrl={previewUrl} />
            </Card>

            <Card title="切分结果">
                <ChunksSection
                    docStatus={doc.status}
                    chunksQuery={chunksQuery}
                    page={chunkPage}
                    onPageChange={setChunkPage}
                    onPickChunk={setActiveChunkId}
                />
            </Card>

            <Modal
                title="Chunk 完整内容"
                open={!!activeChunkId}
                onCancel={() => setActiveChunkId(null)}
                footer={null}
                width={720}
            >
                {chunkDetailQuery.isLoading ? (
                    <Skeleton active />
                ) : chunkDetailQuery.data ? (
                    <ChunkDetailBody chunk={chunkDetailQuery.data} />
                ) : null}
            </Modal>

            <Modal
                title="编辑权限标签"
                open={tagsModalOpen}
                onCancel={() => setTagsModalOpen(false)}
                confirmLoading={tagsMutation.isPending}
                destroyOnHidden
                okText="保存"
                onOk={async () => {
                    const values = await tagsForm.validateFields()
                    await tagsMutation.mutateAsync(values.permission_tags ?? [])
                }}
            >
                <Form form={tagsForm} layout="vertical">
                    <Form.Item
                        name="permission_tags"
                        label="权限标签"
                        extra="留空视为公开"
                    >
                        <PermissionTagsField />
                    </Form.Item>
                </Form>
            </Modal>
            </div>
        </div>
    )
}