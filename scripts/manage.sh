#!/bin/bash

# Claude Relay Service 管理脚本
# 用于安装、更新、卸载、启动、停止、重启服务
# 可以使用 crs 快捷命令调用

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;36m'  # 改为青色（Cyan），更易读
MAGENTA='\033[0;35m'
BOLD='\033[1m'
NC='\033[0m' # No Color

# 默认配置
DEFAULT_INSTALL_DIR="$HOME/claude-relay-service"
DEFAULT_REDIS_HOST="localhost"
DEFAULT_REDIS_PORT="6379"
DEFAULT_REDIS_PASSWORD=""
DEFAULT_APP_PORT="3000"

# 全局变量
INSTALL_DIR=""
APP_DIR=""
REDIS_HOST=""
REDIS_PORT=""
REDIS_PASSWORD=""
APP_PORT=""
PUBLIC_IP_CACHE_FILE="/tmp/.crs_public_ip_cache"
PUBLIC_IP_CACHE_DURATION=3600  # 1小时缓存

# 打印带颜色的消息
print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# 检测操作系统
detect_os() {
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        if [ -f /etc/debian_version ]; then
            OS="debian"
            PACKAGE_MANAGER="apt-get"
        elif [ -f /etc/redhat-release ]; then
            OS="redhat"
            PACKAGE_MANAGER="yum"
        elif [ -f /etc/arch-release ]; then
            OS="arch"
            PACKAGE_MANAGER="pacman"
        else
            OS="unknown"
        fi
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        OS="macos"
        PACKAGE_MANAGER="brew"
    else
        OS="unknown"
    fi
}

# 检查命令是否存在
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# 检查端口是否被占用
check_port() {
    local port=$1
    if command_exists lsof; then
        lsof -i ":$port" >/dev/null 2>&1
    elif command_exists netstat; then
        netstat -tuln | grep ":$port " >/dev/null 2>&1
    elif command_exists ss; then
        ss -tuln | grep ":$port " >/dev/null 2>&1
    else
        return 1
    fi
}

# 生成随机字符串
generate_random_string() {
    local length=$1
    if command_exists openssl; then
        openssl rand -hex $((length/2))
    else
        cat /dev/urandom | tr -dc 'a-zA-Z0-9' | fold -w $length | head -n 1
    fi
}

# 获取公网IP
get_public_ip() {
    local cached_ip=""
    local cache_age=0
    
    # 检查缓存
    if [ -f "$PUBLIC_IP_CACHE_FILE" ]; then
        local current_time=$(date +%s)
        local cache_time=$(stat -c %Y "$PUBLIC_IP_CACHE_FILE" 2>/dev/null || stat -f %m "$PUBLIC_IP_CACHE_FILE" 2>/dev/null || echo 0)
        cache_age=$((current_time - cache_time))
        
        if [ $cache_age -lt $PUBLIC_IP_CACHE_DURATION ]; then
            cached_ip=$(cat "$PUBLIC_IP_CACHE_FILE" 2>/dev/null)
            if [ -n "$cached_ip" ]; then
                echo "$cached_ip"
                return 0
            fi
        fi
    fi
    
    # 获取新的公网IP
    local public_ip=""
    if command_exists curl; then
        public_ip=$(curl -s --connect-timeout 5 https://ipinfo.io/json | grep -o '"ip":"[^"]*"' | cut -d'"' -f4 2>/dev/null)
    elif command_exists wget; then
        public_ip=$(wget -qO- --timeout=5 https://ipinfo.io/json | grep -o '"ip":"[^"]*"' | cut -d'"' -f4 2>/dev/null)
    fi
    
    # 如果获取失败，尝试备用API
    if [ -z "$public_ip" ]; then
        if command_exists curl; then
            public_ip=$(curl -s --connect-timeout 5 https://api.ipify.org 2>/dev/null)
        elif command_exists wget; then
            public_ip=$(wget -qO- --timeout=5 https://api.ipify.org 2>/dev/null)
        fi
    fi
    
    # 保存到缓存
    if [ -n "$public_ip" ]; then
        echo "$public_ip" > "$PUBLIC_IP_CACHE_FILE"
        echo "$public_ip"
    else
        echo "localhost"
    fi
}

# 检查Node.js版本
check_node_version() {
    if ! command_exists node; then
        return 1
    fi
    
    local node_version=$(node -v | sed 's/v//')
    local major_version=$(echo $node_version | cut -d. -f1)
    
    if [ "$major_version" -lt 18 ]; then
        return 1
    fi
    
    return 0
}

# 安装Node.js 18+
install_nodejs() {
    print_info "Starting Node.js 18+ installation"
    
    case $OS in
        "debian")
            # 使用 NodeSource 仓库
            curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
            sudo $PACKAGE_MANAGER install -y nodejs
            ;;
        "redhat")
            curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
            sudo $PACKAGE_MANAGER install -y nodejs
            ;;
        "arch")
            sudo $PACKAGE_MANAGER -S --noconfirm nodejs npm
            ;;
        "macos")
            if ! command_exists brew; then
                print_error "Please install Homebrew first: https://brew.sh"
                return 1
            fi
            brew install node@18
            ;;
        *)
            print_error "Unsupported operating system, please install Node.js 18+ manually"
            return 1
            ;;
    esac
    
    # 验证安装
    if check_node_version; then
        print_success "Node.js installed successfully: $(node -v)"
        return 0
    else
        print_error "Node.js installation failed or version does not meet requirements"
        return 1
    fi
}

# 安装基础依赖
install_dependencies() {
    print_info "Checking and installing base dependencies..."
    
    local deps_to_install=()
    
    # 检查 git
    if ! command_exists git; then
        deps_to_install+=("git")
    fi
    
    # 检查其他基础工具
    case $OS in
        "debian"|"redhat")
            if ! command_exists curl; then
                deps_to_install+=("curl")
            fi
            if ! command_exists wget; then
                deps_to_install+=("wget")
            fi
            if ! command_exists lsof; then
                deps_to_install+=("lsof")
            fi
            ;;
    esac
    
    # 安装缺失的依赖
    if [ ${#deps_to_install[@]} -gt 0 ]; then
        print_info "Requires installation: ${deps_to_install[*]}"
        case $OS in
            "debian")
                sudo $PACKAGE_MANAGER update
                sudo $PACKAGE_MANAGER install -y "${deps_to_install[@]}"
                ;;
            "redhat")
                sudo $PACKAGE_MANAGER install -y "${deps_to_install[@]}"
                ;;
            "arch")
                sudo $PACKAGE_MANAGER -S --noconfirm "${deps_to_install[@]}"
                ;;
            "macos")
                brew install "${deps_to_install[@]}"
                ;;
        esac
    fi
    
    # 检查 Node.js
    if ! check_node_version; then
        print_warning "Node.js 18+ not detected"
        install_nodejs || return 1
    else
        print_success "Node.js version check passed: $(node -v)"
    fi
    
    # 检查 npm
    if ! command_exists npm; then
        print_error "npm is not installed"
        return 1
    else
        print_success "npm version: $(npm -v)"
    fi
    
    return 0
}

# 检查Redis
check_redis() {
    print_info "Checking Redis configuration..."
    
    # 交互式询问Redis配置
    echo -e "\n${BLUE} Redis configuration ${NC}"
    echo -n "Redis host (default: $DEFAULT_REDIS_HOST): "
    read input
    REDIS_HOST=${input:-$DEFAULT_REDIS_HOST}
    
    echo -n "Redis port (default: $DEFAULT_REDIS_PORT): "
    read input
    REDIS_PORT=${input:-$DEFAULT_REDIS_PORT}
    
    echo -n "Redis password (default: none): "
    read -s input
    echo
    REDIS_PASSWORD=${input:-$DEFAULT_REDIS_PASSWORD}
    
    # 测试Redis连接
    print_info "Testing Redis connection..."
    if command_exists redis-cli; then
        local redis_args=(-h "$REDIS_HOST" -p "$REDIS_PORT")
        if [ -n "$REDIS_PASSWORD" ]; then
            redis_args+=(-a "$REDIS_PASSWORD")
        fi

        if redis-cli "${redis_args[@]}" ping 2>/dev/null | grep -q "PONG"; then
            print_success "Redis connected successfully"
            return 0
        else
            print_error "Redis connection failed"
            return 1
        fi
    else
        print_warning "redis-cli not installed, skipping connection test"
        # 仅检查端口是否开放
        if check_port $REDIS_PORT; then
            print_info "Detected port $REDIS_PORT is open"
            return 0
        else
            print_warning "Port $REDIS_PORT is not open, make sure Redis is running"
            return 1
        fi
    fi
}

# 安装本地Redis（可选）
install_local_redis() {
    print_info "Install Redis locally? (y/N): "
    read -n 1 install_redis
    echo
    
    if [[ ! "$install_redis" =~ ^[Yy]$ ]]; then
        return 0
    fi
    
    case $OS in
        "debian")
            sudo $PACKAGE_MANAGER update
            sudo $PACKAGE_MANAGER install -y redis-server
            sudo systemctl start redis-server
            sudo systemctl enable redis-server
            ;;
        "redhat")
            sudo $PACKAGE_MANAGER install -y redis
            sudo systemctl start redis
            sudo systemctl enable redis
            ;;
        "arch")
            sudo $PACKAGE_MANAGER -S --noconfirm redis
            sudo systemctl start redis
            sudo systemctl enable redis
            ;;
        "macos")
            brew install redis
            brew services start redis
            ;;
        *)
            print_error "Unsupported operating system, please install Redis manually"
            return 1
            ;;
    esac
    
    print_success "Redis installation complete"
    return 0
}


# 检查是否已安装
check_installation() {
    if [ -d "$APP_DIR" ] && [ -f "$APP_DIR/package.json" ]; then
        return 0
    fi
    return 1
}

# 将安装路径持久化到本地（用于后续 update/status 自动识别自定义安装目录）
persist_install_path() {
    local conf_dir="$HOME/.config/crs"
    local conf_file="$conf_dir/install.conf"

    mkdir -p "$conf_dir" 2>/dev/null || true
    if ! { echo "INSTALL_DIR=\"$INSTALL_DIR\"" > "$conf_file" && echo "APP_DIR=\"$APP_DIR\"" >> "$conf_file"; }; then
        print_warning "Unable to write $conf_file, later updates may not find the install directory"
        return 1
    fi
    return 0
}

# 安装服务
install_service() {
    print_info "Starting Claude Relay Service installation..."
    
    # 询问安装目录
    echo -n "Install directory (default: $DEFAULT_INSTALL_DIR): "
    read input
    INSTALL_DIR=${input:-$DEFAULT_INSTALL_DIR}
    APP_DIR="$INSTALL_DIR/app"
    
    # 询问服务端口
    echo -n "Service port (default: $DEFAULT_APP_PORT): "
    read input
    APP_PORT=${input:-$DEFAULT_APP_PORT}
    
    # 检查端口是否被占用
    if check_port $APP_PORT; then
        print_warning "Port $APP_PORT is already in use"
        echo -n "Continue? (y/N): "
        read -n 1 continue_install
        echo
        if [[ ! "$continue_install" =~ ^[Yy]$ ]]; then
            return 1
        fi
    fi
    
    # 检查是否已安装
    if check_installation; then
        print_warning "Installed service detected"
        echo -n "Reinstall? (y/N): "
        read -n 1 reinstall
        echo
        if [[ ! "$reinstall" =~ ^[Yy]$ ]]; then
            return 0
        fi
    fi
    
    # 创建安装目录
    mkdir -p "$INSTALL_DIR"
    
    # 克隆项目
    print_info "Cloning project code..."
    if [ -d "$APP_DIR" ]; then
        rm -rf "$APP_DIR"
    fi
    
    if ! git clone https://github.com/Wei-Shaw/claude-relay-service.git "$APP_DIR"; then
        print_error "Failed to clone project"
        return 1
    fi
    
    # 进入项目目录
    cd "$APP_DIR"
    
    # 安装npm依赖
    print_info "Installing project dependencies..."
    npm install
    
    # 确保脚本有执行权限（仅在权限不正确时设置）
    if [ -f "$APP_DIR/scripts/manage.sh" ] && [ ! -x "$APP_DIR/scripts/manage.sh" ]; then
        chmod +x "$APP_DIR/scripts/manage.sh"
        print_success "Script execute permission set"
    fi
    
    # 创建配置文件
    print_info "Creating config files..."
    
    # 复制示例配置
    if [ -f "config/config.example.js" ]; then
        cp config/config.example.js config/config.js
    fi
    
    # 创建.env文件
    cat > .env << EOF
# 环境变量配置
NODE_ENV=production
PORT=$APP_PORT

# JWT配置
JWT_SECRET=$(generate_random_string 64)

# 加密配置
ENCRYPTION_KEY=$(generate_random_string 32)

# Redis配置
REDIS_HOST=$REDIS_HOST
REDIS_PORT=$REDIS_PORT
REDIS_PASSWORD=$REDIS_PASSWORD

# 日志配置
LOG_LEVEL=info
EOF
    
    # 运行setup命令
    print_info "Running initial setup..."
    npm run setup
    
    # 获取预构建的前端文件
    print_info "Fetching prebuilt frontend files..."
    
    # 创建目标目录
    mkdir -p web/admin-spa/dist
    
    # 从 web-dist 分支获取构建好的文件
    if git ls-remote --heads origin web-dist | grep -q web-dist; then
        print_info "Downloading frontend files from the web-dist branch..."
        
        # 创建临时目录用于 clone
        TEMP_CLONE_DIR=$(mktemp -d)
        
        # 使用 sparse-checkout 来只获取需要的文件
        git clone --depth 1 --branch web-dist --single-branch \
            https://github.com/Wei-Shaw/claude-relay-service.git \
            "$TEMP_CLONE_DIR" 2>/dev/null || {
            # 如果 HTTPS 失败，尝试使用当前仓库的 remote URL
            REPO_URL=$(git config --get remote.origin.url)
            git clone --depth 1 --branch web-dist --single-branch "$REPO_URL" "$TEMP_CLONE_DIR"
        }
        
        # 复制文件到目标目录（排除 .git 和 README.md）
        rsync -av --exclude='.git' --exclude='README.md' "$TEMP_CLONE_DIR/" web/admin-spa/dist/ 2>/dev/null || {
            # 如果没有 rsync，使用 cp
            cp -r "$TEMP_CLONE_DIR"/* web/admin-spa/dist/ 2>/dev/null
            rm -rf web/admin-spa/dist/.git 2>/dev/null
            rm -f web/admin-spa/dist/README.md 2>/dev/null
        }
        
        # 清理临时目录
        rm -rf "$TEMP_CLONE_DIR"
        
        print_success "Frontend files downloaded"
    else
        print_warning "web-dist branch not found, trying a local build..."
        
        # 检查是否有 Node.js 和 npm
        if command_exists npm; then
            # 回退到原始构建方式
            if [ -f "web/admin-spa/package.json" ]; then
                print_info "Starting local frontend build..."
                cd web/admin-spa
                npm install
                npm run build
                cd ../..
                print_success "Frontend local build complete"
            else
                print_error "Frontend project files not found"
            fi
        else
            print_error "Unable to obtain frontend files, and the local environment cannot build them"
            print_info "Make sure the repository has the web-dist branch configured correctly"
        fi
    fi
    
    # 创建软链接
    create_symlink
    
    print_success "Installation complete!"
    
    # 自动启动服务
    print_info "Starting service..."
    start_service
    
    # 等待服务启动
    sleep 3
    
    # 显示状态
    show_status
    
    # 获取公网IP
    local public_ip=$(get_public_ip)
    
    echo -e "\n${GREEN} Service installed and started successfully! ${NC}"
    echo -e "\n${YELLOW} Address: ${NC}"
    echo -e "  Local Web: ${GREEN}http://localhost:$APP_PORT/web${NC}"
    echo -e "  Local API: ${GREEN}http://localhost:$APP_PORT/api/v1${NC}"
    if [ "$public_ip" != "localhost" ]; then
        echo -e "  Public Web: ${GREEN}http://$public_ip:$APP_PORT/web${NC}"
        echo -e "  Public API: ${GREEN}http://$public_ip:$APP_PORT/api/v1${NC}"
    fi
    echo -e "\n${YELLOW} Management commands: ${NC}"
    echo "  View status: crs status"
    echo "  Stop service: crs stop"
    echo "  Restart service: crs restart"
}


# 更新服务
update_service() {
    if ! check_installation; then
        print_error "Service not installed, run first: $0 install"
        return 1
    fi
    
    print_info "Updating Claude Relay Service..."
    
    cd "$APP_DIR"
    
    # 保存当前运行状态
    local was_running=false
    if pgrep -f "node.*src/app.js" > /dev/null; then
        was_running=true
        print_info "Service is running, it will restart automatically after updating..."
        stop_service
    fi
    
    # 备份配置文件（只备份.env，config.js可从example恢复）
    print_info "Backing up config files..."
    if [ -f ".env" ]; then
        cp .env .env.backup.$(date +%Y%m%d%H%M%S)
    fi
    
    # 检查本地修改
    print_info "Checking local file changes..."
    local has_changes=false
    if git status --porcelain | grep -v "^??" | grep -q .; then
        has_changes=true
        print_warning "Local files have been modified:"
        git status --short | grep -v "^??"
        echo ""
        echo -e "${YELLOW} Warning: updating will overwrite local changes with the remote version! ${NC}"
        
        # 创建本地修改的备份
        local backup_branch="backup-$(date +%Y%m%d-%H%M%S)"
        print_info "Creating backup branch for local changes: $backup_branch"
        git stash push -m "Backup before update $(date +%Y-%m-%d)" >/dev/null 2>&1
        git branch "$backup_branch" 2>/dev/null || true
        
        echo -e "${GREEN} Created backup branch: $backup_branch${NC}"
        echo "To restore, run: git checkout $backup_branch"
        echo ""
        
        echo -n "Continue updating? (y/N): "
        read -n 1 confirm_update
        echo
        
        if [[ ! "$confirm_update" =~ ^[Yy]$ ]]; then
            print_info "Update cancelled"
            # 恢复 stash 的修改
            git stash pop >/dev/null 2>&1 || true
            # 如果之前在运行，重新启动服务
            if [ "$was_running" = true ]; then
                print_info "Restarting service..."
                start_service
            fi
            return 0
        fi
    fi
    
    # 获取最新代码（强制使用远程版本）
    print_info "Fetching latest code..."
    
    # 先获取远程更新
    if ! git fetch origin main; then
        print_error "Failed to fetch remote code, check your network connection"
        return 1
    fi
    
    # 强制重置到远程版本
    print_info "Applying remote updates..."
    if ! git reset --hard origin/main; then
        print_error "Failed to reset to the remote version"
        # 尝试恢复
        print_info "Trying to restore..."
        git reset --hard HEAD
        return 1
    fi
    
    # 清理未跟踪的文件（可选，保留用户新建的文件）
    # git clean -fd  # 注释掉，避免删除用户的新文件
    
    print_success "Code updated to the latest version"
    
    # 更新依赖
    print_info "Updating dependencies..."
    npm install
    
    # 确保脚本有执行权限（仅在权限不正确时设置）
    if [ -f "$APP_DIR/scripts/manage.sh" ] && [ ! -x "$APP_DIR/scripts/manage.sh" ]; then
        chmod +x "$APP_DIR/scripts/manage.sh"
    fi
    
    # 获取最新的预构建前端文件
    print_info "Updating frontend files..."
    
    # 创建目标目录
    mkdir -p web/admin-spa/dist
    
    # 清理旧的前端文件（保留用户自定义文件）
    if [ -d "web/admin-spa/dist" ]; then
        print_info "Cleaning up old frontend files..."
        # 只删除已知的前端文件，保留用户可能添加的自定义文件
        rm -rf web/admin-spa/dist/assets 2>/dev/null
        rm -f web/admin-spa/dist/index.html 2>/dev/null
        rm -f web/admin-spa/dist/favicon.ico 2>/dev/null
    fi
    
    # 从 web-dist 分支获取构建好的文件
    if git ls-remote --heads origin web-dist | grep -q web-dist; then
        print_info "Downloading the latest frontend files from the web-dist branch..."
        
        # 创建临时目录用于 clone
        TEMP_CLONE_DIR=$(mktemp -d)
        
        # 添加错误处理
        if [ ! -d "$TEMP_CLONE_DIR" ]; then
            print_error "Unable to create temporary directory"
            return 1
        fi
        
        # 使用 sparse-checkout 来只获取需要的文件，添加重试机制
        local clone_success=false
        for attempt in 1 2 3; do
            print_info "Trying to download frontend files (attempt $attempt)..."
            
            if git clone --depth 1 --branch web-dist --single-branch \
                https://github.com/Wei-Shaw/claude-relay-service.git \
                "$TEMP_CLONE_DIR" 2>/dev/null; then
                clone_success=true
                break
            fi
            
            # 如果 HTTPS 失败，尝试使用当前仓库的 remote URL
            REPO_URL=$(git config --get remote.origin.url)
            if git clone --depth 1 --branch web-dist --single-branch "$REPO_URL" "$TEMP_CLONE_DIR" 2>/dev/null; then
                clone_success=true
                break
            fi
            
            if [ $attempt -lt 3 ]; then
                print_warning "Download failed, retrying in 2 seconds..."
                sleep 2
            fi
        done
        
        if [ "$clone_success" = false ]; then
            print_error "Unable to download frontend files"
            rm -rf "$TEMP_CLONE_DIR"
            return 1
        fi
        
        # 复制文件到目标目录（排除 .git 和 README.md）
        rsync -av --exclude='.git' --exclude='README.md' "$TEMP_CLONE_DIR/" web/admin-spa/dist/ 2>/dev/null || {
            # 如果没有 rsync，使用 cp
            cp -r "$TEMP_CLONE_DIR"/* web/admin-spa/dist/ 2>/dev/null
            rm -rf web/admin-spa/dist/.git 2>/dev/null
            rm -f web/admin-spa/dist/README.md 2>/dev/null
        }
        
        # 清理临时目录
        rm -rf "$TEMP_CLONE_DIR"
        
        print_success "Frontend files updated"
    else
        print_warning "web-dist branch not found, trying a local build..."
        
        # 检查是否有 Node.js 和 npm
        if command_exists npm; then
            # 回退到原始构建方式
            if [ -f "web/admin-spa/package.json" ]; then
                print_info "Starting local frontend build..."
                cd web/admin-spa
                npm install
                npm run build
                cd ../..
                print_success "Frontend local build complete"
            else
                print_error "Frontend project files not found"
            fi
        else
            print_error "Unable to obtain frontend files, and the local environment cannot build them"
            print_info "Make sure the repository has the web-dist branch configured correctly"
        fi
    fi
    
    # 更新软链接到最新版本
    create_symlink

    # 持久化安装路径，便于后续 update/status 自动识别
    persist_install_path || true
    
    # 如果之前在运行，则重新启动服务
    if [ "$was_running" = true ]; then
        print_info "Restarting service..."
        start_service
    fi
    
    print_success "Update complete!"
    
    # 显示更新摘要
    echo ""
    echo -e "${BLUE}=== Update summary ===${NC}"
    
    # 显示版本信息
    if [ -f "$APP_DIR/VERSION" ]; then
        echo -e "Current version: ${GREEN}$(cat "$APP_DIR/VERSION")${NC}"
    fi
    
    # 显示最新的提交信息
    local latest_commit=$(git log -1 --oneline 2>/dev/null)
    if [ -n "$latest_commit" ]; then
        echo -e "Latest commit: ${GREEN}$latest_commit${NC}"
    fi
    
    # 显示备份信息
    echo -e "\n${YELLOW} Config file backup: ${NC}"
    ls -la .env.backup.* 2>/dev/null | tail -3 || echo "  No backup file"
    
    # 提醒用户检查配置
    echo -e "\n${YELLOW} Tip: ${NC}"
    echo "  - config file was backed up automatically"
    echo "  - local changes (if any) were saved to a backup branch"
    echo "  - check your .env and config/config.js configuration"
    
    echo -e "\n${BLUE}==================${NC}"
}

# 卸载服务
uninstall_service() {
    if [ -z "$INSTALL_DIR" ]; then
        echo -n "Enter install directory (default: $DEFAULT_INSTALL_DIR): "
        read input
        INSTALL_DIR=${input:-$DEFAULT_INSTALL_DIR}
        APP_DIR="$INSTALL_DIR/app"
    fi
    
    if [ ! -d "$INSTALL_DIR" ]; then
        print_error "Install directory does not exist"
        return 1
    fi
    
    print_warning "About to uninstall Claude Relay Service"
    echo -n "Are you sure you want to uninstall? (y/N): "
    read -n 1 confirm
    echo
    
    if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
        return 0
    fi
    
    # 停止服务
    stop_service
    
    # 备份数据
    echo -n "Back up data? (y/N): "
    read -n 1 backup
    echo
    
    if [[ "$backup" =~ ^[Yy]$ ]]; then
        local backup_dir="$HOME/claude-relay-backup-$(date +%Y%m%d%H%M%S)"
        mkdir -p "$backup_dir"
        
        # Redis使用系统默认位置，不需要备份
        
        # 备份配置文件
        if [ -f "$APP_DIR/.env" ]; then
            cp "$APP_DIR/.env" "$backup_dir/"
        fi
        if [ -f "$APP_DIR/config/config.js" ]; then
            cp "$APP_DIR/config/config.js" "$backup_dir/"
        fi
        
        print_success "Data backed up to: $backup_dir"
    fi
    
    # 删除安装目录
    rm -rf "$INSTALL_DIR"
    
    print_success "Uninstall complete!"
}

# 启动服务
start_service() {
    if ! check_installation; then
        print_error "Service not installed, run first: $0 install"
        return 1
    fi
    
    print_info "Starting service..."
    
    cd "$APP_DIR"
    
    # 检查是否已运行
    if pgrep -f "node.*src/app.js" > /dev/null; then
        print_warning "Service is already running"
        return 0
    fi
    
    # 确保日志目录存在
    mkdir -p "$APP_DIR/logs"
    
    # 检查pm2是否可用并且不是从package.json脚本调用的
    if command_exists pm2 && [ "$1" != "--no-pm2" ]; then
        print_info "Starting service with pm2..."
        # 直接使用pm2启动，避免循环调用
        pm2 start "$APP_DIR/src/app.js" --name "claude-relay" --log "$APP_DIR/logs/pm2.log" 2>/dev/null
        sleep 2
        
        # 检查是否启动成功
        if pm2 list 2>/dev/null | grep -q "claude-relay"; then
            print_success "Service started via pm2"
            pm2 save 2>/dev/null || true
        else
            print_warning "pm2 failed to start, trying to start directly..."
            start_service_direct
        fi
    else
        start_service_direct
    fi
    
    sleep 2
    
    # 验证服务是否成功启动
    if pgrep -f "node.*src/app.js" > /dev/null; then
        show_status
    else
        print_error "Service failed to start, check the logs: $APP_DIR/logs/service.log"
        if [ -f "$APP_DIR/logs/service.log" ]; then
            echo "Recent error logs:"
            tail -n 20 "$APP_DIR/logs/service.log"
        fi
        return 1
    fi
}

# 直接启动服务（不使用pm2）
start_service_direct() {
    print_info "Starting service as a background process..."
    
    # 使用setsid创建新会话，确保进程完全脱离终端
    if command_exists setsid; then
        # setsid方式（推荐）
        setsid nohup node "$APP_DIR/src/app.js" > "$APP_DIR/logs/service.log" 2>&1 < /dev/null &
        local pid=$!
        sleep 1
        
        # 获取实际的子进程PID
        local real_pid=$(pgrep -f "node.*src/app.js" | head -1)
        if [ -n "$real_pid" ]; then
            echo $real_pid > "$APP_DIR/.pid"
            print_success "Service started in background (PID: $real_pid)"
        else
            echo $pid > "$APP_DIR/.pid"
            print_success "Service started in background (PID: $pid)"
        fi
    else
        # 备用方式：使用nohup和disown
        nohup node "$APP_DIR/src/app.js" > "$APP_DIR/logs/service.log" 2>&1 < /dev/null &
        local pid=$!
        disown $pid 2>/dev/null || true
        echo $pid > "$APP_DIR/.pid"
        print_success "Service started in background (PID: $pid)"
    fi
}

# 停止服务
stop_service() {
    print_info "Stopping service..."
    
    # 尝试使用pm2停止
    if command_exists pm2 && [ -n "$APP_DIR" ] && [ -d "$APP_DIR" ]; then
        cd "$APP_DIR" 2>/dev/null
        pm2 stop claude-relay 2>/dev/null || true
        pm2 delete claude-relay 2>/dev/null || true
    fi
    
    # 使用PID文件停止
    if [ -f "$APP_DIR/.pid" ]; then
        local pid=$(cat "$APP_DIR/.pid")
        if kill -0 $pid 2>/dev/null; then
            kill $pid
            rm -f "$APP_DIR/.pid"
        fi
    fi
    
    # 强制停止所有相关进程
    pkill -f "node.*src/app.js" 2>/dev/null || true
    
    # 等待进程完全退出（最多等待10秒）
    local wait_count=0
    while pgrep -f "node.*src/app.js" > /dev/null; do
        if [ $wait_count -ge 10 ]; then
            print_warning "Process stop timed out, trying to force-kill..."
            pkill -9 -f "node.*src/app.js" 2>/dev/null || true
            sleep 1
            break
        fi
        sleep 1
        wait_count=$((wait_count + 1))
    done
    
    # 最终确认进程已停止
    if pgrep -f "node.*src/app.js" > /dev/null; then
        print_error "Unable to fully stop the service process"
        return 1
    fi
    
    print_success "Service stopped"
}

# 重启服务
restart_service() {
    print_info "Restarting service..."
    
    # 停止服务并检查结果
    if ! stop_service; then
        print_error "Failed to stop service"
        return 1
    fi
    
    # 短暂等待，确保端口释放
    sleep 1
    
    # 启动服务，如果失败则重试
    local retry_count=0
    while [ $retry_count -lt 3 ]; do
        # 清除可能的僵尸进程检测
        if ! pgrep -f "node.*src/app.js" > /dev/null; then
            # 进程确实已停止，可以启动
            if start_service; then
                return 0
            fi
        fi
        
        retry_count=$((retry_count + 1))
        if [ $retry_count -lt 3 ]; then
            print_warning "Start failed, retrying in 2 seconds (attempt $retry_count)..."
            sleep 2
        fi
    done
    
    print_error "Failed to restart service"
    return 1
}

# 更新模型价格
update_model_pricing() {
    if ! check_installation; then
        print_error "Service not installed, run first: $0 install"
        return 1
    fi
    
    print_info "Updating model pricing data..."
    
    cd "$APP_DIR"
    
    # 运行更新脚本
    if npm run update:pricing; then
        print_success "Model pricing data updated"
        
        # 显示更新后的信息
        if [ -f "data/model_pricing.json" ]; then
            local model_count=$(grep -o '"[^"]*"\s*:' data/model_pricing.json | wc -l)
            local file_size=$(du -h data/model_pricing.json | cut -f1)
            echo -e "\n Update info:"
            echo -e "  Model count: ${GREEN}$model_count${NC}"
            echo -e "  File size: ${GREEN}$file_size${NC}"
            echo -e "  File location: $APP_DIR/data/model_pricing.json"
        fi
    else
        print_error "Model pricing data update failed"
        return 1
    fi
}

# 切换分支
switch_branch() {
    if ! check_installation; then
        print_error "Service not installed, run first: $0 install"
        return 1
    fi
    
    cd "$APP_DIR"
    
    # 获取当前分支
    local current_branch=$(git branch --show-current 2>/dev/null)
    if [ -z "$current_branch" ]; then
        print_error "Unable to get current branch info"
        return 1
    fi
    
    print_info "Current branch: ${GREEN}$current_branch${NC}"
    
    # 获取所有远程分支
    print_info "Fetching remote branch list..."
    git fetch origin --prune >/dev/null 2>&1
    
    # 显示可用分支
    echo -e "\n${YELLOW} Available branches: ${NC}"
    local branches=$(git branch -r | grep -v HEAD | sed 's/origin\///' | sed 's/^ *//')
    local branch_array=()
    local i=1
    
    while IFS= read -r branch; do
        if [ "$branch" = "$current_branch" ]; then
            echo -e "  $i) $branch ${GREEN} (current) ${NC}"
        else
            echo "  $i) $branch"
        fi
        branch_array+=("$branch")
        ((i++))
    done <<< "$branches"
    
    echo ""
    echo -n "Select the branch to switch to (enter number or branch name, 0 to cancel): "
    read branch_choice
    
    # 处理用户输入
    local target_branch=""
    if [ "$branch_choice" = "0" ]; then
        print_info "Switch cancelled"
        return 0
    elif [[ "$branch_choice" =~ ^[0-9]+$ ]]; then
        # 用户输入的是编号
        local index=$((branch_choice - 1))
        if [ $index -ge 0 ] && [ $index -lt ${#branch_array[@]} ]; then
            target_branch="${branch_array[$index]}"
        else
            print_error "Invalid number"
            return 1
        fi
    else
        # 用户输入的是分支名
        target_branch="$branch_choice"
        # 验证分支是否存在
        if ! echo "$branches" | grep -q "^$target_branch$"; then
            print_error "Branch '$target_branch' does not exist"
            return 1
        fi
    fi
    
    # 如果是同一个分支，无需切换
    if [ "$target_branch" = "$current_branch" ]; then
        print_info "Already on branch $target_branch"
        return 0
    fi
    
    print_info "Preparing to switch to branch: ${GREEN}$target_branch${NC}"
    
    # 保存当前运行状态
    local was_running=false
    if pgrep -f "node.*src/app.js" > /dev/null; then
        was_running=true
        print_info "Service is running, it will restart automatically after switching..."
        stop_service
    fi
    
    # 处理本地修改（主要是权限变更导致的）
    print_info "Checking local changes..."
    
    # 先重置所有权限相关的修改（特别是manage.sh的权限）
    git status --porcelain | while read -r line; do
        local file=$(echo "$line" | awk '{print $2}')
        if [ -n "$file" ]; then
            # 检查是否只是权限变更
            if git diff --summary "$file" 2>/dev/null | grep -q "mode change"; then
                print_info "Reset file permission changes: $file"
                git checkout HEAD -- "$file" 2>/dev/null || true
            fi
        fi
    done
    
    # 检查是否还有其他实质性修改
    if git status --porcelain | grep -v "^??" | grep -q .; then
        print_warning "Local file changes detected:"
        git status --short | grep -v "^??"
        echo ""
        echo -n "Save these changes? (y/N): "
        read -n 1 save_changes
        echo
        
        if [[ "$save_changes" =~ ^[Yy]$ ]]; then
            # 暂存修改
            print_info "Stashing local changes..."
            git stash push -m "Branch switch from $current_branch to $target_branch $(date +%Y-%m-%d)" >/dev/null 2>&1
        else
            # 丢弃修改
            print_info "Discarding local changes..."
            git reset --hard HEAD >/dev/null 2>&1
        fi
    fi
    
    # 切换分支
    print_info "Switching branch..."
    
    # 检查本地是否已有该分支
    if git show-ref --verify --quiet "refs/heads/$target_branch"; then
        # 本地已有分支，切换并更新
        if ! git checkout "$target_branch" 2>/dev/null; then
            print_error "Failed to switch branch"
            return 1
        fi
        
        # 更新到最新
        print_info "Updating to the latest remote version..."
        git pull origin "$target_branch" --rebase 2>/dev/null || {
            # 如果rebase失败，使用reset
            print_warning "Update failed, force-syncing to the remote version..."
            git fetch origin "$target_branch"
            git reset --hard "origin/$target_branch"
        }
    else
        # 创建并切换到新分支
        if ! git checkout -b "$target_branch" "origin/$target_branch" 2>/dev/null; then
            print_error "Failed to create and switch branch"
            return 1
        fi
    fi
    
    print_success "Switched to branch: $target_branch"
    
    # 确保脚本有执行权限（切换分支后必须执行）
    if [ -f "$APP_DIR/scripts/manage.sh" ]; then
        chmod +x "$APP_DIR/scripts/manage.sh"
        print_info "Script execute permission set"
    fi
    
    # 更新依赖（如果package.json有变化）
    if git diff "$current_branch..$target_branch" --name-only | grep -q "package.json"; then
        print_info "package.json change detected, updating dependencies..."
        npm install
    fi
    
    # 更新前端文件（如果切换到不同版本）
    if [ "$target_branch" != "$current_branch" ]; then
        print_info "Updating frontend files..."
        
        # 创建目标目录
        mkdir -p web/admin-spa/dist
        
        # 清理旧的前端文件
        if [ -d "web/admin-spa/dist" ]; then
            rm -rf web/admin-spa/dist/* 2>/dev/null || true
        fi
        
        # 尝试从对应的 web-dist 分支获取前端文件
        if git ls-remote --heads origin "web-dist-$target_branch" | grep -q "web-dist-$target_branch"; then
            print_info "from web-dist-$target_branch branch, downloading frontend files..."
            local web_branch="web-dist-$target_branch"
        elif git ls-remote --heads origin web-dist | grep -q web-dist; then
            print_info "Downloading frontend files from the web-dist branch..."
            local web_branch="web-dist"
        else
            print_warning "Prebuilt frontend files not found"
            web_branch=""
        fi
        
        if [ -n "$web_branch" ]; then
            # 创建临时目录用于 clone
            TEMP_CLONE_DIR=$(mktemp -d)
            
            # 下载前端文件
            if git clone --depth 1 --branch "$web_branch" --single-branch \
                https://github.com/Wei-Shaw/claude-relay-service.git \
                "$TEMP_CLONE_DIR" 2>/dev/null; then
                
                # 复制文件到目标目录
                rsync -av --exclude='.git' --exclude='README.md' "$TEMP_CLONE_DIR/" web/admin-spa/dist/ 2>/dev/null || {
                    cp -r "$TEMP_CLONE_DIR"/* web/admin-spa/dist/ 2>/dev/null
                    rm -rf web/admin-spa/dist/.git 2>/dev/null
                    rm -f web/admin-spa/dist/README.md 2>/dev/null
                }
                
                print_success "Frontend files updated"
            else
                print_warning "Failed to download frontend files"
            fi
            
            # 清理临时目录
            rm -rf "$TEMP_CLONE_DIR"
        fi
    fi
    
    # 检查是否有暂存的修改可以恢复
    if [[ "$save_changes" =~ ^[Yy]$ ]] && git stash list | grep -q "Branch switch from $current_branch to $target_branch"; then
        echo ""
        echo -n "Restore previously stashed changes? (y/N): "
        read -n 1 restore_stash
        echo
        
        if [[ "$restore_stash" =~ ^[Yy]$ ]]; then
            print_info "Restoring stashed changes..."
            git stash pop >/dev/null 2>&1 || print_warning "Conflicts occurred while restoring changes, please resolve manually"
        fi
    fi
    
    # 如果之前在运行，则重新启动服务
    if [ "$was_running" = true ]; then
        print_info "Restarting service..."
        start_service
    fi
    
    # 显示切换后的信息
    echo ""
    echo -e "${GREEN}=== Branch switch complete ===${NC}"
    echo -e "Current branch: ${GREEN}$target_branch${NC}"
    
    # 显示版本信息
    if [ -f "$APP_DIR/VERSION" ]; then
        echo -e "Current version: ${GREEN}$(cat "$APP_DIR/VERSION")${NC}"
    fi
    
    # 显示最新提交
    local latest_commit=$(git log -1 --oneline 2>/dev/null)
    if [ -n "$latest_commit" ]; then
        echo -e "Latest commit: ${GREEN}$latest_commit${NC}"
    fi
    
    echo ""
    print_info "Tip: if you run into problems, you can run 'crs update' Force update to the latest version"
}

# 显示状态
show_status() {
    echo -e "\n${BLUE}=== Claude Relay Service status ===${NC}"
    
    # 获取实际端口
    local actual_port="$APP_PORT"
    if [ -z "$actual_port" ] && [ -f "$APP_DIR/.env" ]; then
        actual_port=$(grep "^PORT=" "$APP_DIR/.env" 2>/dev/null | cut -d'=' -f2)
    fi
    actual_port=${actual_port:-3000}
    
    # 检查进程
    local pid=$(pgrep -f "node.*src/app.js" | head -1)
    if [ -n "$pid" ]; then
        echo -e "Service status: ${GREEN} Running ${NC}"
        echo "Process PID: $pid"
        
        # 显示进程信息
        if command_exists ps; then
            local proc_info=$(ps -p $pid -o comm,etime,rss --no-headers 2>/dev/null)
            if [ -n "$proc_info" ]; then
                echo "Process info: $proc_info"
            fi
        fi
        echo "Service port: $actual_port"
        
        # 获取公网IP
        local public_ip=$(get_public_ip)
        
        # 显示访问地址
        echo -e "\n Address:"
        echo -e "  Local Web: ${GREEN}http://localhost:$actual_port/web${NC}"
        echo -e "  Local API: ${GREEN}http://localhost:$actual_port/api/v1${NC}"
        if [ "$public_ip" != "localhost" ]; then
            echo -e "  Public Web: ${GREEN}http://$public_ip:$actual_port/web${NC}"
            echo -e "  Public API: ${GREEN}http://$public_ip:$actual_port/api/v1${NC}"
        fi
    else
        echo -e "Service status: ${RED} Not running ${NC}"
    fi
    
    # 显示安装信息
    if [ -n "$INSTALL_DIR" ] && [ -d "$INSTALL_DIR" ]; then
        echo -e "\n Install directory: $INSTALL_DIR"
    elif [ -d "$DEFAULT_INSTALL_DIR" ]; then
        echo -e "\n Install directory: $DEFAULT_INSTALL_DIR"
    fi
    
    # Redis状态
    if command_exists redis-cli; then
        echo -e "\n Redis status:"
        local redis_cmd="redis-cli"
        if [ -n "$REDIS_HOST" ]; then
            redis_cmd="$redis_cmd -h $REDIS_HOST"
        fi
        if [ -n "$REDIS_PORT" ]; then
            redis_cmd="$redis_cmd -p $REDIS_PORT"
        fi
        if [ -n "$REDIS_PASSWORD" ]; then
            redis_cmd="$redis_cmd -a '$REDIS_PASSWORD'"
        fi
        
        if $redis_cmd ping 2>/dev/null | grep -q "PONG"; then
            echo -e "  Connection status: ${GREEN} Normal ${NC}"
        else
            echo -e "  Connection status: ${RED} Error ${NC}"
        fi
    fi
    
    echo -e "\n${BLUE}===========================${NC}"
}

# 显示帮助
show_help() {
    echo "Claude Relay Service management script"
    echo ""
    echo "Usage: $0 [Command]"
    echo ""
    echo "Command:"
    echo "  install        - Install service"
    echo "  update         - Update service"
    echo "  uninstall      - Uninstall service"
    echo "  start          - Start service"
    echo "  stop           - Stop service"
    echo "  restart        - Restart service"
    echo "  status         - View status"
    echo "  switch-branch  - Switch branch"
    echo "  update-pricing - Update model pricing data"
    echo "  symlink        - Create crs shortcut command"
    echo "  help           - Show help"
    echo ""
}

# 交互式菜单
show_menu() {
    clear
    echo -e "${BOLD}======================================${NC}"
    echo -e "${BOLD}  Claude Relay Service (CRS) management tool  ${NC}"
    echo -e "${BOLD}======================================${NC}"
    echo ""
    
    # 显示当前状态
    echo -e "${YELLOW} Current status: ${NC}"
    if check_installation; then
        echo -e "  Install status: ${GREEN} Installed ${NC} (directory: $INSTALL_DIR)"
        
        # 获取实际端口
        local actual_port="$APP_PORT"
        if [ -z "$actual_port" ] && [ -f "$APP_DIR/.env" ]; then
            actual_port=$(grep "^PORT=" "$APP_DIR/.env" 2>/dev/null | cut -d'=' -f2)
        fi
        actual_port=${actual_port:-3000}
        
        # 检查服务状态
        local pid=$(pgrep -f "node.*src/app.js" | head -1)
        if [ -n "$pid" ]; then
            echo -e "  Running status: ${GREEN} Running ${NC}"
            echo -e "  Process PID: $pid"
            echo -e "  Service port: $actual_port"
            
            # 获取公网IP
            local public_ip=$(get_public_ip)
            if [ "$public_ip" != "localhost" ]; then
                echo -e "  Public address: ${GREEN}http://$public_ip:$actual_port/web${NC}"
            else
                echo -e "  Web UI: ${GREEN}http://localhost:$actual_port/web${NC}"
            fi
        else
            echo -e "  Running status: ${RED} Not running ${NC}"
        fi
    else
        echo -e "  Install status: ${RED} Not installed ${NC}"
    fi
    
    # Redis状态
    if command_exists redis-cli && [ -n "$REDIS_HOST" ]; then
        local redis_cmd="redis-cli -h $REDIS_HOST -p ${REDIS_PORT:-6379}"
        if [ -n "$REDIS_PASSWORD" ]; then
            redis_cmd="$redis_cmd -a '$REDIS_PASSWORD'"
        fi
        
        if $redis_cmd ping 2>/dev/null | grep -q "PONG"; then
            echo -e "  Redis status: ${GREEN} Connection OK ${NC}"
        else
            echo -e "  Redis status: ${RED} Connection error ${NC}"
        fi
    fi
    
    echo ""
    echo -e "${BOLD}--------------------------------------${NC}"
    echo -e "${YELLOW} Select an action: ${NC}"
    echo ""
    
    if ! check_installation; then
        echo "  1) Install service"
        echo "  2) Exit"
        echo ""
        echo -n "Enter an option [1-2]: "
    else
        echo "  1) View status"
        echo "  2) Start service"
        echo "  3) Stop service"
        echo "  4) Restart service"
        echo "  5) Update service"
        echo "  6) Switch branch"
        echo "  7) Update model pricing"
        echo "  8) Uninstall service"
        echo "  9) Exit"
        echo ""
        echo -n "Enter an option [1-9]: "
    fi
}

# 处理菜单选择
handle_menu_choice() {
    local choice=$1
    
    if ! check_installation; then
        case $choice in
            1)
                echo ""
                # 检查依赖
                if ! install_dependencies; then
                    print_error "Dependency installation failed"
                    echo -n "Press Enter to continue..."
                    read
                    return 1
                fi
                
                # 检查Redis
                if ! check_redis; then
                    print_warning "Redis connection failed"
                    install_local_redis
                    
                    # 重新测试连接
                    REDIS_HOST="localhost"
                    REDIS_PORT="6379"
                    if ! check_redis; then
                        print_error "Redis configuration failed, please install and configure Redis manually"
                        echo -n "Press Enter to continue..."
                        read
                        return 1
                    fi
                fi
                
                # 安装服务
                install_service
                
                # 创建软链接
                create_symlink
                
                echo -n "Press Enter to continue..."
                read
                ;;
            2)
                echo "Exit management tool"
                exit 0
                ;;
            *)
                print_error "Invalid option"
                sleep 1
                ;;
        esac
    else
        case $choice in
            1)
                echo ""
                show_status
                echo -n "Press Enter to continue..."
                read
                ;;
            2)
                echo ""
                start_service
                echo -n "Press Enter to continue..."
                read
                ;;
            3)
                echo ""
                stop_service
                echo -n "Press Enter to continue..."
                read
                ;;
            4)
                echo ""
                restart_service
                echo -n "Press Enter to continue..."
                read
                ;;
            5)
                echo ""
                update_service
                echo -n "Press Enter to continue..."
                read
                ;;
            6)
                echo ""
                switch_branch
                echo -n "Press Enter to continue..."
                read
                ;;
            7)
                echo ""
                update_model_pricing
                echo -n "Press Enter to continue..."
                read
                ;;
            8)
                echo ""
                uninstall_service
                if [ $? -eq 0 ]; then
                    exit 0
                fi
                ;;
            9)
                echo "Exit management tool"
                exit 0
                ;;
            *)
                print_error "Invalid option"
                sleep 1
                ;;
        esac
    fi
}

# 创建软链接
create_symlink() {
    # 获取脚本的绝对路径
    local script_path=""
    
    # 优先使用项目中的 manage.sh（在 app/scripts 目录下）
    if [ -n "$APP_DIR" ] && [ -f "$APP_DIR/scripts/manage.sh" ]; then
        script_path="$APP_DIR/scripts/manage.sh"
        # 确保脚本有执行权限
        chmod +x "$script_path" 2>/dev/null || sudo chmod +x "$script_path" 2>/dev/null || true
    elif [ -f "/app/scripts/manage.sh" ] && [ "$(basename "$0")" = "manage.sh" ]; then
        # Docker 容器中的路径
        script_path="/app/scripts/manage.sh"
    elif command_exists realpath; then
        script_path="$(realpath "$0")"
    elif command_exists readlink && readlink -f "$0" >/dev/null 2>&1; then
        script_path="$(readlink -f "$0")"
    else
        # 备用方法：使用pwd和脚本名
        script_path="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
    fi
    
    local symlink_path="/usr/bin/crs"
    
    print_info "Creating command-line shortcut..."
    print_info "APP_DIR: $APP_DIR"
    print_info "Script path: $script_path"
    
    # 检查脚本文件是否存在
    if [ ! -f "$script_path" ]; then
        print_error "Script file not found: $script_path"
        print_info "Current directory: $(pwd)"
        print_info "Script parameters \$0: $0"
        if [ -n "$APP_DIR" ]; then
            print_info "Checking project directory structure:"
            ls -la "$APP_DIR/" 2>/dev/null | head -5
            if [ -d "$APP_DIR/scripts" ]; then
                print_info "scripts directory contents:"
                ls -la "$APP_DIR/scripts/" 2>/dev/null | grep manage.sh
            fi
        fi
        return 1
    fi
    
    # 如果已存在，直接删除并重新创建（默认使用代码中的最新版本）
    if [ -L "$symlink_path" ] || [ -f "$symlink_path" ]; then
        print_info "Updating existing symlink..."
        sudo rm -f "$symlink_path" 2>/dev/null || {
            print_error "Failed to delete old files"
            return 1
        }
    fi
    
    # 创建软链接
    if sudo ln -s "$script_path" "$symlink_path"; then
        print_success "Shortcut command created 'crs'"
        echo "You can now use it anywhere 'crs' command to manage the service"
        
        # 验证软链接
        if [ -L "$symlink_path" ]; then
            print_info "Symlink verified"
        else
            print_warning "Symlink verification failed"
        fi
    else
        print_error "Failed to create symlink"
        print_info "Run the following command manually:"
        echo "  sudo ln -s '$script_path' '$symlink_path'"
        return 1
    fi
}

# 加载已安装的配置
load_config() {
    # 1) 优先使用外部显式提供的 APP_DIR
    if [ -n "$APP_DIR" ] && [ -f "$APP_DIR/package.json" ]; then
        :
    else
        # 2) 若提供了 INSTALL_DIR，则据此推导 APP_DIR
        if [ -n "$INSTALL_DIR" ]; then
            if [ -d "$INSTALL_DIR/app" ] && [ -f "$INSTALL_DIR/app/package.json" ]; then
                APP_DIR="$INSTALL_DIR/app"
            elif [ -f "$INSTALL_DIR/package.json" ]; then
                APP_DIR="$INSTALL_DIR"
            fi
        fi

        # 3) 尝试从持久化配置读取安装位置
        if [ -z "$APP_DIR" ]; then
            local conf_file="$HOME/.config/crs/install.conf"
            if [ -f "$conf_file" ]; then
                local conf_install_dir
                local conf_app_dir
                conf_install_dir=$(awk -F= '/^INSTALL_DIR=/{sub(/^"/,"",$2); sub(/"$/, "", $2); print $2}' "$conf_file" 2>/dev/null)
                conf_app_dir=$(awk -F= '/^APP_DIR=/{sub(/^"/,"",$2); sub(/"$/, "", $2); print $2}' "$conf_file" 2>/dev/null)

                if [ -n "$conf_app_dir" ] && [ -f "$conf_app_dir/package.json" ]; then
                    APP_DIR="$conf_app_dir"
                    [ -z "$INSTALL_DIR" ] && INSTALL_DIR="$(cd "$conf_app_dir/.." 2>/dev/null && pwd)"
                elif [ -n "$conf_install_dir" ]; then
                    if [ -d "$conf_install_dir/app" ] && [ -f "$conf_install_dir/app/package.json" ]; then
                        INSTALL_DIR="$conf_install_dir"
                        APP_DIR="$conf_install_dir/app"
                    elif [ -f "$conf_install_dir/package.json" ]; then
                        INSTALL_DIR="$conf_install_dir"
                        APP_DIR="$conf_install_dir"
                    fi
                fi
            fi
        fi

        # 4) 基于脚本自身路径推导（处理从 app/scripts/manage.sh 或软链调用的情形）
        if [ -z "$APP_DIR" ]; then
            local script_path=""
            if [ -n "$APP_DIR" ] && [ -f "$APP_DIR/scripts/manage.sh" ]; then
                script_path="$APP_DIR/scripts/manage.sh"
            elif command_exists realpath; then
                script_path="$(realpath "$0" 2>/dev/null)"
            elif command_exists readlink && readlink -f "$0" >/dev/null 2>&1; then
                script_path="$(readlink -f "$0")"
            else
                script_path="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
            fi
            local script_dir="$(cd "$(dirname "$script_path")" && pwd)"
            local parent_dir="$(cd "$script_dir/.." && pwd)"
            if [ -f "$parent_dir/package.json" ]; then
                APP_DIR="$parent_dir"
                INSTALL_DIR="$(cd "$parent_dir/.." 2>/dev/null && pwd)"
            elif [ -f "$parent_dir/app/package.json" ]; then
                APP_DIR="$parent_dir/app"
                INSTALL_DIR="$parent_dir"
            fi
        fi

        # 5) 退回到默认目录逻辑
        if [ -z "$INSTALL_DIR" ]; then
            if [ -d "$DEFAULT_INSTALL_DIR" ]; then
                INSTALL_DIR="$DEFAULT_INSTALL_DIR"
            fi
        fi
        if [ -n "$INSTALL_DIR" ] && [ -z "$APP_DIR" ]; then
            if [ -d "$INSTALL_DIR/app" ] && [ -f "$INSTALL_DIR/app/package.json" ]; then
                APP_DIR="$INSTALL_DIR/app"
            elif [ -f "$INSTALL_DIR/package.json" ]; then
                APP_DIR="$INSTALL_DIR"
            else
                APP_DIR="$INSTALL_DIR/app"
            fi
        fi
    fi

    # 6) 加载 .env 配置（如存在）
    if [ -n "$APP_DIR" ] && [ -f "$APP_DIR/.env" ]; then
        export $(cat "$APP_DIR/.env" | grep -v '^#' | xargs)
        APP_PORT=$(grep "^PORT=" "$APP_DIR/.env" 2>/dev/null | cut -d'=' -f2)
    fi
}

# 主函数
main() {
    # 检测操作系统
    detect_os
    
    if [ "$OS" == "unknown" ]; then
        print_error "Unsupported operating system"
        exit 1
    fi
    
    # 加载配置
    load_config
    
    # 处理命令
    case "$1" in
        install)
            # 检查依赖
            if ! install_dependencies; then
                print_error "Dependency installation failed"
                exit 1
            fi
            
            # 检查Redis
            if ! check_redis; then
                print_warning "Redis connection failed"
                install_local_redis
                
                # 重新测试连接
                REDIS_HOST="localhost"
                REDIS_PORT="6379"
                if ! check_redis; then
                    print_error "Redis configuration failed, please install and configure Redis manually"
                    exit 1
                fi
            fi
            
            # 安装服务
            install_service
            
            # 创建软链接
            create_symlink
            ;;
        update)
            update_service
            ;;
        uninstall)
            uninstall_service
            ;;
        start)
            start_service
            ;;
        stop)
            stop_service
            ;;
        restart)
            restart_service
            ;;
        status)
            show_status
            ;;
        switch-branch)
            switch_branch
            ;;
        update-pricing)
            update_model_pricing
            ;;
        symlink)
            # 单独创建软链接
            # 确保 APP_DIR 已设置
            if [ -z "$APP_DIR" ]; then
                print_error "Install the project before creating the symlink"
                print_info "Run: $0 install"
                exit 1
            fi
            create_symlink
            ;;
        help)
            show_help
            ;;
        "")
            # 无参数时显示交互式菜单
            while true; do
                show_menu
                read choice
                handle_menu_choice "$choice"
            done
            ;;
        *)
            print_error "Unknown command: $1"
            echo ""
            show_help
            ;;
    esac
}

# 运行主函数
main "$@"
