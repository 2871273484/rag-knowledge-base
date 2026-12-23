import { useEffect, useState } from 'react'
import { App, Button, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag } from 'antd'
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import {
    useAssignRolesMutation,
    useCreateUserMutation,
    useDeleteUserMutation,
    useUpdateUserMutation,
    useUsers,
} from '@/api/users'
import { useRoles } from '@/api/roles'
import type { UserRead } from '@/client/types.gen'
import { useAuthStore } from '@/stores/authStore'

type CreateFormValues = {
    username: string
    display_name: string
    password: string
    role_ids: string[]
}

type EditFormValues = {
    display_name: string
    status: 'active' | 'disabled'
    password?: string
    role_ids: string[]
}

export function UsersPage() {
    const { message } = App.useApp()
    const [page, setPage] = useState(1)
    const pageSize = 20
    const currentUserId = useAuthStore((s) => s.user?.id)
    const [createOpen, setCreateOpen] = useState(false)
    const [editTarget, setEditTarget] = useState<UserRead | null>(null)

    const { data, isLoading } = useUsers(page, pageSize)
    const deleteMutation = useDeleteUserMutation()

    const columns: ColumnsType<UserRead> = [
        { title: '用户名', dataIndex: 'username', width: 140 },
        { title: '昵称', dataIndex: 'display_name', width: 160 },
        {
            title: '状态',
            dataIndex: 'status',
            width: 100,
            render: (status: UserRead['status']) =>
                status === 'active' ? (
                    <Tag color="success">启用</Tag>
                ) : (
                    <Tag color="default">禁用</Tag>
                ),
        },
        {
            title: '角色',
            dataIndex: 'roles',
            render: (roles: UserRead['roles']) =>
                roles?.length ? (
                    <Space size={[4, 4]} wrap>
                        {roles.map((r) => (
                            <Tag key={r.id}>{r.name}</Tag>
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
                        title="删除该用户？"
                        okType="danger"
                        disabled={record.id === currentUserId}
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
                            disabled={record.id === currentUserId}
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
                    新建用户
                </Button>
            </div>
            <div className="panel panel-pad">
            <Table
                rowKey="id"
                loading={isLoading}
                columns={columns}
                dataSource={data?.items ?? []}
                pagination={{
                    current: page,
                    pageSize,
                    total: data?.total ?? 0,
                    onChange: (p) => setPage(p),
                    showSizeChanger: false,
                }}
                scroll={{ x: 900 }}
            />
            </div>
            <CreateUserModal open={createOpen} onClose={() => setCreateOpen(false)} />
            <EditUserModal target={editTarget} onClose={() => setEditTarget(null)} />
        </div>
    )
}

function CreateUserModal({ open, onClose }: { open: boolean; onClose: () => void }) {
    const { message } = App.useApp()
    const roles = useRoles()
    const createMutation = useCreateUserMutation()
    const [form] = Form.useForm<CreateFormValues>()

    useEffect(() => {
        if (!open) return
        const defaultRoleId = (roles.data ?? []).find((r) => r.name === 'user')?.id
        form.setFieldsValue({
            username: undefined,
            password: undefined,
            display_name: undefined,
            role_ids: defaultRoleId ? [defaultRoleId] : [],
        })
    }, [open, form, roles.data])

    async function onFinish(values: CreateFormValues) {
        try {
            await createMutation.mutateAsync({
                username: values.username,
                display_name: values.display_name,
                password: values.password,
                role_ids: values.role_ids ?? [],
            })
            message.success('已创建')
            form.resetFields()
            onClose()
        } catch {}
    }

    return (
        <Modal
            title="新建用户"
            open={open}
            onCancel={onClose}
            destroyOnHidden
            confirmLoading={createMutation.isPending}
            onOk={() => form.submit()}
            okText="确定"
            cancelText="取消"
        >
            <Form form={form} layout="vertical" onFinish={onFinish}>
                <Form.Item
                    name="username"
                    label="用户名（账号）"
                    extra="登录标识，创建后不可改"
                    rules={[
                        { required: true, message: '请输入用户名' },
                        { min: 2, max: 64, message: '2–64 个字符' },
                    ]}
                >
                    <Input autoComplete="off" placeholder="如 alice" />
                </Form.Item>
                <Form.Item
                    name="password"
                    label="初始密码"
                    rules={[
                        { required: true, message: '请输入初始密码' },
                        { min: 4, message: '至少 4 位' },
                    ]}
                >
                    <Input.Password autoComplete="new-password" placeholder="如 alice1234" />
                </Form.Item>
                <Form.Item
                    name="display_name"
                    label="昵称"
                    rules={[{ required: true, message: '请输入昵称' }, { max: 128 }]}
                >
                    <Input placeholder="界面展示名" />
                </Form.Item>
                <Form.Item name="role_ids" label="角色">
                    <Select
                        mode="multiple"
                        allowClear
                        loading={roles.isLoading}
                        options={(roles.data ?? []).map((r) => ({
                            value: r.id,
                            label: r.name,
                        }))}
                        placeholder="选择角色，默认 user"
                    />
                </Form.Item>
            </Form>
        </Modal>
    )
}

function EditUserModal({
    target,
    onClose,
}: {
    target: UserRead | null
    onClose: () => void
}) {
    const { message } = App.useApp()
    const roles = useRoles()
    const updateMutation = useUpdateUserMutation()
    const assignMutation = useAssignRolesMutation()
    const [form] = Form.useForm<EditFormValues>()
    const open = Boolean(target)

    useEffect(() => {
        if (!target) return
        form.setFieldsValue({
            display_name: target.display_name,
            status: target.status,
            password: undefined,
            role_ids: target.roles?.map((r) => r.id) ?? [],
        })
    }, [target, form])

    async function onFinish(values: EditFormValues) {
        if (!target) return
        try {
            // 1) 基础字段; password 留空时不更新
            await updateMutation.mutateAsync({
                userId: target.id,
                body: {
                    display_name: values.display_name,
                    status: values.status,
                    password: values.password ? values.password : null,
                },
            })
            // 2) 角色单独 PUT, 避免和 password 校验干扰
            await assignMutation.mutateAsync({
                userId: target.id,
                body: { role_ids: values.role_ids },
            })
            message.success('已保存')
            form.resetFields()
            onClose()
        } catch {}
    }

    return (
        <Modal
            title={target ? `编辑用户 · ${target.username}` : '编辑用户'}
            open={open}
            onCancel={onClose}
            destroyOnHidden
            confirmLoading={updateMutation.isPending || assignMutation.isPending}
            onOk={() => form.submit()}
            okText="保存"
        >
            <Form form={form} layout="vertical" onFinish={onFinish}>
                <Form.Item
                    name="display_name"
                    label="昵称"
                    rules={[{ required: true, message: '请输入昵称' }, { max: 128 }]}
                >
                    <Input />
                </Form.Item>
                <Form.Item
                    name="status"
                    label="状态"
                    rules={[{ required: true, message: '请选择状态' }]}
                >
                    <Select
                        options={[
                            { value: 'active', label: '启用' },
                            { value: 'disabled', label: '禁用' },
                        ]}
                    />
                </Form.Item>
                <Form.Item
                    name="password"
                    label="重置密码"
                    rules={[{ min: 4, message: '至少 4 位' }]}
                    extra="留空则不修改密码"
                >
                    <Input.Password autoComplete="new-password" placeholder="可选" />
                </Form.Item>
                <Form.Item name="role_ids" label="角色">
                    <Select
                        mode="multiple"
                        allowClear
                        loading={roles.isLoading}
                        options={(roles.data ?? []).map((r) => ({
                            value: r.id,
                            label: r.name,
                        }))}
                        placeholder="选择角色"
                    />
                </Form.Item>
            </Form>
        </Modal>
    )
}
