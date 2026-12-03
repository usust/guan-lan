# 观澜

孟子曰：“孔子登东山而小鲁，登泰山而小天下。故观于海者难为水，游于圣人之门者难为言。**观水有术，必观其澜。**日月有明，容光必照焉。”

## 本地开发

在 `backend/cmd/guanlan` 目录中，首次运行前复制 `config.example.ini` 为 `config.ini`，通过环境变量 `GUANLAN_ADMIN_PASSWORD` 设置 12–128 字节的管理员密码，然后执行 `go run .`。

在 `frontend` 目录中运行 `npm ci` 安装依赖，用 `npm run dev` 启动前端。如需从局域网访问，使用 `npm run dev -- --host 0.0.0.0`。

## 赛题资源管理配置

平台数据目录的 `config/` 下有三份 YAML 配置。`question-attributes.yaml` 保存题型、知识点和难度，`question-resources.yaml` 保存赛题及其版本，`activity-archives.yaml` 保存竞赛与练习集的归档和用题记录。

新安装的配置列表均为空。在管理页面保存修改会同步更新对应文件。也可以直接编辑 YAML，刷新页面后生效。配置文件中的空列表写作 `[]`，正在使用的题目属性和资源版本须保留。

## AMD64 与 ARM64 容器节点

一个赛题 ZIP 可以携带同一镜像的双架构 TAR。支持包含 `linux/amd64` 和 `linux/arm64` 版本的 Docker Save 或 OCI 镜像归档。两个版本应声明相同的服务端口。导入赛题时平台保存两个版本，运行验收和启动实例时各节点只加载自己的版本。

默认节点使用 `docker_endpoint` 和 `runtime_public_host`。要加入第二台机器，在 `config.ini` 的 `[guanlan]` 下增加一行，例如 `docker_node.arm-worker = unix:///run/guanlan/arm-worker.sock, arm-worker.example.org`，然后重启后端。逗号前是管理机上连接该节点 Docker Engine 的 Unix Socket，可通过 SSH 转发；逗号后是从管理机和选手机器均可访问的节点地址。节点名和 Socket 的对应关系应保持稳定，移除节点前先停止该节点的实例。

在管理页面对赛题执行「运行验收」，平台会在架构匹配的各节点上试运行。发布后，新实例优先分配到已通过验收、在线且实例数最少的匹配节点。已有实例的状态查询、停止和到期清理会回到原节点。更换 Docker Engine 或新增节点后，需重新验收才能在新引擎上运行。
