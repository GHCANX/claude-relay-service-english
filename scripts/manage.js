#!/usr/bin/env node

const { spawn, exec } = require('child_process')
const fs = require('fs')
const path = require('path')
const process = require('process')

const PID_FILE = path.join(__dirname, '..', 'claude-relay-service.pid')
const LOG_FILE = path.join(__dirname, '..', 'logs', 'service.log')
const ERROR_LOG_FILE = path.join(__dirname, '..', 'logs', 'service-error.log')
const APP_FILE = path.join(__dirname, '..', 'src', 'app.js')

class ServiceManager {
  constructor() {
    this.ensureLogDir()
  }

  ensureLogDir() {
    const logDir = path.dirname(LOG_FILE)
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true })
    }
  }

  getPid() {
    try {
      if (fs.existsSync(PID_FILE)) {
        const pid = parseInt(fs.readFileSync(PID_FILE, 'utf8').trim())
        return pid
      }
    } catch (error) {
      console.error('Failed to read PID file:', error.message)
    }
    return null
  }

  isProcessRunning(pid) {
    try {
      process.kill(pid, 0)
      return true
    } catch (error) {
      return false
    }
  }

  writePid(pid) {
    try {
      fs.writeFileSync(PID_FILE, pid.toString())
      console.log(`✅ PID ${pid} Saved to ${PID_FILE}`)
    } catch (error) {
      console.error('Failed to write PID file:', error.message)
    }
  }

  removePidFile() {
    try {
      if (fs.existsSync(PID_FILE)) {
        fs.unlinkSync(PID_FILE)
        console.log('🗑️  PID file cleaned up')
      }
    } catch (error) {
      console.error('Failed to clean up PID file:', error.message)
    }
  }

  getStatus() {
    const pid = this.getPid()
    if (pid && this.isProcessRunning(pid)) {
      return { running: true, pid }
    }
    return { running: false, pid: null }
  }

  start(daemon = false) {
    const status = this.getStatus()
    if (status.running) {
      console.log(`⚠️  Service is already running (PID: ${status.pid})`)
      return false
    }

    console.log('🚀 Starting Claude Relay Service...')

    if (daemon) {
      // 后台运行模式 - 使用nohup实现真正的后台运行
      const { exec: execChild } = require('child_process')

      const command = `nohup node "${APP_FILE}" > "${LOG_FILE}" 2> "${ERROR_LOG_FILE}" & echo $!`

      execChild(command, (error, stdout) => {
        if (error) {
          console.error('❌ Background start failed:', error.message)
          return
        }

        const pid = parseInt(stdout.trim())
        if (pid && !isNaN(pid)) {
          this.writePid(pid)
          console.log(`🔄 Service started in background (PID: ${pid})`)
          console.log(`📝 Log file: ${LOG_FILE}`)
          console.log(`❌ Error log: ${ERROR_LOG_FILE}`)
          console.log('✅ The terminal can now be closed safely')
        } else {
          console.error('❌ Unable to get process ID')
        }
      })

      // 给exec一点时间执行
      setTimeout(() => {
        process.exit(0)
      }, 1000)
    } else {
      // 前台运行模式
      const child = spawn('node', [APP_FILE], {
        stdio: 'inherit'
      })

      console.log(`🔄 Service started (PID: ${child.pid})`)

      this.writePid(child.pid)

      // 监听进程退出
      child.on('exit', (code, signal) => {
        this.removePidFile()
        if (code !== 0) {
          console.log(`💥 Process exited (code: ${code}, signal: ${signal})`)
        }
      })

      child.on('error', (error) => {
        console.error('❌ Start failed:', error.message)
        this.removePidFile()
      })
    }

    return true
  }

  stop() {
    const status = this.getStatus()
    if (!status.running) {
      console.log('⚠️  Service is not running')
      this.removePidFile() // 清理可能存在的过期PID文件
      return false
    }

    console.log(`🛑 Stopping service (PID: ${status.pid})...`)

    try {
      // 优雅关闭：先发送SIGTERM
      process.kill(status.pid, 'SIGTERM')

      // 等待进程退出
      let attempts = 0
      const maxAttempts = 30 // 30秒超时

      const checkExit = setInterval(() => {
        attempts++
        if (!this.isProcessRunning(status.pid)) {
          clearInterval(checkExit)
          console.log('✅ Service stopped')
          this.removePidFile()
          return
        }

        if (attempts >= maxAttempts) {
          clearInterval(checkExit)
          console.log('⚠️  Graceful shutdown timed out, force-killing process...')
          try {
            process.kill(status.pid, 'SIGKILL')
            console.log('✅ Service force-stopped')
          } catch (error) {
            console.error('❌ Force stop failed:', error.message)
          }
          this.removePidFile()
        }
      }, 1000)
    } catch (error) {
      console.error('❌ Failed to stop service:', error.message)
      this.removePidFile()
      return false
    }

    return true
  }

  restart(daemon = false) {
    console.log('🔄 Restarting service...')
    this.stop()
    // 等待停止完成
    setTimeout(() => {
      this.start(daemon)
    }, 2000)

    return true
  }

  status() {
    const status = this.getStatus()
    if (status.running) {
      console.log(`✅ Service is running (PID: ${status.pid})`)

      // 显示进程信息
      exec(`ps -p ${status.pid} -o pid,ppid,pcpu,pmem,etime,cmd --no-headers`, (error, stdout) => {
        if (!error && stdout.trim()) {
          console.log('\n📊 Process info:')
          console.log('PID\tPPID\tCPU%\tMEM%\tTIME\t\tCOMMAND')
          console.log(stdout.trim())
        }
      })
    } else {
      console.log('❌ Service not running')
    }
    return status.running
  }

  logs(lines = 50) {
    console.log(`📖 Last ${lines} log lines:\n`)

    exec(`tail -n ${lines} ${LOG_FILE}`, (error, stdout) => {
      if (error) {
        console.error('Failed to read logs:', error.message)
        return
      }
      console.log(stdout)
    })
  }

  help() {
    console.log(`
🔧 Claude Relay Service process manager

Usage: npm run service <command> [options]

Important:
  To pass arguments, use the -- separator in the npm run command
  npm run service <command> -- [options]

Command:
  start [-d|--daemon]   Start service (-d: run in background)
  stop                  Stop service
  restart [-d|--daemon] Restart service (-d: run in background)
  status                View service status
  logs [lines]          View logs (default 50 lines)
  help                  Show help

Command aliases:
  s, start              Start service
  r, restart            Restart service
  st, status            View status
  l, log, logs          View logs
  halt, stop            Stop service
  h, help               Show help

Example:
  npm run service start              # Start in foreground
  npm run service -- start -d        # Start in background (correct way)
  npm run service:start:d            # Start in background (recommended shortcut)
  npm run service:daemon             # Start in background (recommended shortcut)
  npm run service stop               # Stop service
  npm run service -- restart -d      # Restart in background (correct way)
  npm run service:restart:d          # Restart in background (recommended shortcut)
  npm run service status             # View status
  npm run service logs               # View logs
  npm run service -- logs 100        # View the last 100 log lines

Recommended shortcuts (no -- separator needed):
  npm run service:start:d            # Same as npm run service -- start -d
  npm run service:restart:d          # Same as npm run service -- restart -d
  npm run service:daemon             # Same as npm run service -- start -d

Use the script directly (recommended):
  node scripts/manage.js start -d    # Start in background
  node scripts/manage.js restart -d  # Restart in background
  node scripts/manage.js status      # View status
  node scripts/manage.js logs 100    # View the last 100 log lines

File location:
  PID file: ${PID_FILE}
  Log file: ${LOG_FILE}
  Error log: ${ERROR_LOG_FILE}
        `)
  }
}

// 主程序
function main() {
  const manager = new ServiceManager()
  const args = process.argv.slice(2)
  const command = args[0]
  const isDaemon = args.includes('-d') || args.includes('--daemon')

  switch (command) {
    case 'start':
    case 's':
      manager.start(isDaemon)
      break
    case 'stop':
    case 'halt':
      manager.stop()
      break
    case 'restart':
    case 'r':
      manager.restart(isDaemon)
      break
    case 'status':
    case 'st':
      manager.status()
      break
    case 'logs':
    case 'log':
    case 'l': {
      const lines = parseInt(args[1]) || 50
      manager.logs(lines)
      break
    }
    case 'help':
    case '--help':
    case '-h':
    case 'h':
      manager.help()
      break
    default:
      console.log('❌ Unknown command:', command)
      manager.help()
      process.exit(1)
  }
}

if (require.main === module) {
  main()
}

module.exports = ServiceManager
