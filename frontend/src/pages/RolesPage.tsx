import { useEffect, useState } from 'react'
import { App, Button, Form, Input, Modal, Popconfirm, Space, Table, Tag } from 'antd'
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import {
    useCreateRoleMutation,
    useDeleteRoleMutation,
    useRoles,
    useUpdateRoleMutation,
} from '@/api/roles'
import type { RoleRead } from '@/client/types.gen'
import { PermissionTagsField } from '@/components/PermissionTagsField'

type RoleFormValues = {
    name: string
    description?: string
    permission_tags: string[]
}

type EditFormValues = {
    description?: string
    permission_tags: string[]
}

export function RolesPage() {
    const { message } = App.useApp()
    const { data, isLoading } = useRoles()
    const deleteMutation = useDeleteRoleMutation()
    const [createOpen, setCreateOpen] = useState(false)
    const [editTarget, setEditTarget] = useState<RoleRead | null>(null)

    const columns: ColumnsType<RoleRead> = [
        { title: '名称', dataIndex: 'name', width: 160 },
        {
            title: '描述',
            dataIndex: 'description',
            render: (v: string) => v || <span style={{ color: '#999' }}>-</span>,
        },
        {
            title: '权限标签',
            dataIndex: 'permission_tags',
            render: (tags: string[] | undefined) =>
                tags?.length ? (
                    <Space size={[4, 4]} wrap>
                        {tags.map((t) => (
                            <Tag key={t}>{t}</Tag>
                        ))}
                    </Space>
                ) : (
                    <span style={{ color: '#999' }}>-</span>
                ),
        },
        {
            title: '创建时间',
            dataIndex: 'created_at',
            width: 180,
            render: (v: string) => new Date(v).toLocaleString('zh-CN'),
        },
        {
            title: '操作',
            width: 180,
            fixed: 'right',
            render: (_, record) => (
                <Space>
                    <Button
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => setEditTarget(record)}
                    >
                        编辑
                    </Button>
                    <Popconfirm
                        title={`删除角色 “${record.name}”？`}
                        okType="danger"
                        disabled={record.name === 'admin'}
                        onConfirm={async () => {
                            try {
                                await deleteMutation.mutateAsync(record.id)
                                message.success('已删除')
                            } catch {}
                        }}
                    >
                        <Button
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                            disabled={record.name === 'admin'}
                        >
                            删除
                        </Button>
                    </Popconfirm>
                </Space>
            ),
        },
    ]

    return (
        <div>
            <div className="toolbar">
                <Button
                    className="toolbar-end"
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => setCreateOpen(true)}
                >
                    新建角色
                </Button>
            </div>
            <div className="panel panel-pad">
            <Table
                rowKey="id"
                loading={isLoading}
                columns={columns}
                dataSource={data ?? []}
                pagination={false}
                scroll={{ x: 800 }}
            />
            </div>
            <CreateRoleModal open={createOpen} onClose={() => setCreateOpen(false)} />
            <EditRoleModal target={editTarget} onClose={() => setEditTarget(null)} />
        </div>
    )
}

function CreateRoleModal({ open, onClose }: { open: boolean; onClose: () => void }) {
    const { message } = App.useApp()
    const createMutation = useCreateRoleMutation()
    const [form] = Form.useForm<RoleFormValues>()

    useEffect(() => {
        if (!open) return
        form.resetFields()
    }, [open, form])

    async function onFinish(values: RoleFormValues) {
        try {
            await createMutation.mutateAsync({
                name: values.name,
                description: values.description ?? '',
                permission_tags: values.permission_tags ?? [],
            })
            message.success('已创建')
            form.resetFields()
            onClose()
        } catch {}
    }

    return (
        <Modal
            title="新建角色"
            open={open}
            onCancel={onClose}
            destroyOnHidden
            confirmLoading={createMutation.isPending}
            onOk={() => form.submit()}
            okText="创建"
            cancelText="取消"
        >
            <Form form={form} layout="vertical" onFinish={onFinish}>
                <Form.Item
                    name="name"
                    label="名称"
                    rules={[{ required: true, message: '请输入名称' }, { max: 64 }]}
                >
                    <Input placeholder="如 hr / finance" />
                </Form.Item>
                <Form.Item name="description" label="描述" rules={[{ max: 256 }]}>
                    <Input.TextArea rows={2} placeholder="可选" />
                </Form.Item>
                <Form.Item name="permission_tags" label="权限标签" initialValue={[]}>
                    <PermissionTagsField placeholder="输入后回车，如 public / hr" />
                </Form.Item>
            </Form>
        </Modal>
    )
}

function EditRoleModal({
    target,
    onClose,
}: {
    target: RoleRead | null
    onClose: () => void
}) {
    const { message } = App.useApp()
    const updateMutation = useUpdateRoleMutation()
    const [form] = Form.useForm<EditFormValues>()
    const open = Boolean(target)

    useEffect(() => {
        if (!target) return
        form.setFieldsValue({
            description: target.description,
            permission_tags: target.permission_tags ?? [],
        })
    }, [target, form])

    async function onFinish(values: EditFormValues) {
        if (!target) return
        try {
            await updateMutation.mutateAsync({
                roleId: target.id,
                body: {
                    description: values.description ?? '',
                    permission_tags: values.permission_tags ?? [],
                },
            })
            message.success('已保存')
            form.resetFields()
            onClose()
        } catch {}
    }

    return (
        <Modal
            title={target ? `编辑角色 · ${target.name}` : '编辑角色'}
            open={open}
            onCancel={onClose}
            destroyOnHidden
            confirmLoading={updateMutation.isPending}
            onOk={() => form.submit()}
            okText="保存"
        >
            <Form form={form} layout="vertical" onFinish={onFinish}>
                <Form.Item name="description" label="描述" rules={[{ max: 256 }]}>
                    <Input.TextArea rows={2} />
                </Form.Item>
                <Form.Item name="permission_tags" label="权限标签">
                    <PermissionTagsField placeholder="输入后回车，如 public / hr" />
                </Form.Item>
            </Form>
        </Modal>
    )
}
