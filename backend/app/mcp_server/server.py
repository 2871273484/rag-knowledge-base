"""FastMCP 实例与工具注册入口。

部署要点：
- stateless_http=True: 每次工具调用独立处理，不维护跨请求 session；
  与 RAG 一次性问答语义天然契合，方便横向扩容
- json_response=True: 响应直接 JSON，不走 SSE，降低浏览器 / Agent 客户端集成成本
- streamable_http_path="/": 让最终挂载路径为 `/mcp` 而非 `/mcp/mcp`（默认为反直觉）

mcp 2.x 把 FastMCP 改名为 MCPServer，传输参数从构造函数挪到了
streamable_http_app()。这里按当前 SDK 调用，对外行为与教程一致。
"""

from mcp.server.mcpserver import MCPServer

from app.mcp_server.tools import register_tools

knowledge_mcp = MCPServer(
    name="rag-knowledge-base",
    instructions=(
        "知识库工具集：先调 ask_knowledge_base 直接问答；"
        "调 list_documents / get_document_status / get_knowledge_base_stats 了解库内文档；"
        "管理员可调 upload_document 上传新文件。"
    ),
)

register_tools(knowledge_mcp)
