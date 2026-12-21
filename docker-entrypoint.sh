#!/bin/sh
set -e

echo "🚀 Claude Relay Service starting..."

# 检查关键环境变量
if [ -z "$JWT_SECRET" ]; then
  echo "❌ Error: JWT_SECRET environment variable is not set"
  echo "   Set JWT_SECRET in docker-compose.yml"
  echo "   e.g.: JWT_SECRET=your-random-secret-key-at-least-32-chars"
  exit 1
fi

if [ -z "$ENCRYPTION_KEY" ]; then
  echo "❌ Error: ENCRYPTION_KEY environment variable is not set"
  echo "   Set ENCRYPTION_KEY in docker-compose.yml"
  echo "   e.g.: ENCRYPTION_KEY=your-32-character-encryption-key"
  exit 1
fi

# 检查并复制配置文件
if [ ! -f "/app/config/config.js" ]; then
  echo "📋 config.js not found, creating from template..."
  if [ -f "/app/config/config.example.js" ]; then
    cp /app/config/config.example.js /app/config/config.js
    echo "✅ config.js created"
  else
    echo "❌ Error: config.example.js not found"
    exit 1
  fi
fi

# 显示配置信息
echo "✅ Environment configuration ready"
echo "   JWT_SECRET: [is set]"
echo "   ENCRYPTION_KEY: [is set]"
echo "   REDIS_HOST: ${REDIS_HOST:-localhost}"
echo "   PORT: ${PORT:-3000}"

# 检查是否需要初始化
if [ ! -f "/app/data/init.json" ]; then
  echo "📋 First start, running initial setup..."
  
  # 如果设置了环境变量，显示提示
  if [ -n "$ADMIN_USERNAME" ] || [ -n "$ADMIN_PASSWORD" ]; then
    echo "📌 Preset admin credentials detected"
  fi
  
  # 执行初始化脚本
  node /app/scripts/setup.js
  
  echo "✅ Initialization complete"
else
  echo "✅ Existing configuration detected, skipping initialization"
  
  # 如果 init.json 存在但环境变量也设置了，显示警告
  if [ -n "$ADMIN_USERNAME" ] || [ -n "$ADMIN_PASSWORD" ]; then
    echo "⚠️  Warning: ADMIN_USERNAME/ADMIN_PASSWORD environment variables detected, but the system is already initialized"
    echo "   To use new credentials, delete data/init.json and restart the container"
  fi
fi

# 启动应用
echo "🌐 Starting Claude Relay Service..."
exec "$@"