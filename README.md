# 观澜

孟子曰：“孔子登东山而小鲁，登泰山而小天下。故观于海者难为水，游于圣人之门者难为言。**观水有术，必观其澜。**日月有明，容光必照焉。”

## 本地开发

在 `backend/cmd/guanlan` 目录中，首次运行前复制 `config.example.ini` 为 `config.ini`，通过环境变量 `GUANLAN_ADMIN_PASSWORD` 设置 12–128 字节的管理员密码，然后执行 `go run .`。

在 `frontend` 目录中运行 `npm ci` 安装依赖，用 `npm run dev` 启动前端。如需从局域网访问，使用 `npm run dev -- --host 0.0.0.0`。
