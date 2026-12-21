const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const chalk = require('chalk')
const ora = require('ora')

const config = require('../config/config')

async function setup() {
  console.log(chalk.blue.bold('\n🚀 Claude Relay Service initial setup\n'))

  const spinner = ora('Running initial setup...').start()

  try {
    // 1. 创建必要目录
    const directories = ['logs', 'data', 'temp']

    directories.forEach((dir) => {
      const dirPath = path.join(__dirname, '..', dir)
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true })
      }
    })

    // 2. 生成环境配置文件
    if (!fs.existsSync(path.join(__dirname, '..', '.env'))) {
      const envTemplate = fs.readFileSync(path.join(__dirname, '..', '.env.example'), 'utf8')

      // 生成随机密钥
      const jwtSecret = crypto.randomBytes(64).toString('hex')
      const encryptionKey = crypto.randomBytes(32).toString('hex')

      const envContent = envTemplate
        .replace('your-jwt-secret-here', jwtSecret)
        .replace('your-encryption-key-here', encryptionKey)

      fs.writeFileSync(path.join(__dirname, '..', '.env'), envContent)
    }

    // 3. 生成或使用环境变量中的管理员凭据
    const adminUsername =
      process.env.ADMIN_USERNAME || `cr_admin_${crypto.randomBytes(4).toString('hex')}`
    const adminPassword =
      process.env.ADMIN_PASSWORD ||
      crypto
        .randomBytes(16)
        .toString('base64')
        .replace(/[^a-zA-Z0-9]/g, '')
        .substring(0, 16)

    // 如果使用了环境变量，显示提示
    if (process.env.ADMIN_USERNAME || process.env.ADMIN_PASSWORD) {
      console.log(chalk.yellow('\n📌 Using admin credentials from environment variables'))
    }

    // 4. 创建初始化完成标记文件
    const initData = {
      initializedAt: new Date().toISOString(),
      adminUsername,
      adminPassword,
      version: '1.0.0'
    }

    fs.writeFileSync(
      path.join(__dirname, '..', 'data', 'init.json'),
      JSON.stringify(initData, null, 2)
    )

    spinner.succeed('Initial setup complete')

    console.log(chalk.green('\n✅ Setup complete!\n'))
    console.log(chalk.yellow('📋 Important:\n'))
    console.log(`   Admin username: ${chalk.cyan(adminUsername)}`)
    console.log(`   Admin password:   ${chalk.cyan(adminPassword)}`)

    // 如果是自动生成的凭据，强调需要保存
    if (!process.env.ADMIN_USERNAME && !process.env.ADMIN_PASSWORD) {
      console.log(
        chalk.red(
          '\n⚠️  Save these credentials now! Changing the password after first sign-in is recommended.'
        )
      )
      console.log(
        chalk.yellow(
          '\n💡 Tip: you can also preset admin credentials with the ADMIN_USERNAME and ADMIN_PASSWORD environment variables.\n'
        )
      )
    } else {
      console.log(chalk.green('\n✅ Using preset admin credentials.\n'))
    }

    console.log(chalk.blue('🚀 Start service:\n'))
    console.log('   npm start              - Start production server')
    console.log('   npm run dev            - Start development server')
    console.log('   npm run cli admin      - Admin CLI tool\n')

    console.log(chalk.blue('🌐 Address:\n'))
    console.log(`   Web admin UI: http://localhost: ${config.server.port}/web`)
    console.log(`   API endpoint:     http://localhost: ${config.server.port}/api/v1/messages`)
    console.log(`   Health check:    http://localhost: ${config.server.port}/health\n`)
  } catch (error) {
    spinner.fail('Initial setup failed')
    console.error(chalk.red('❌ Error:'), error.message)
    process.exit(1)
  }
}

// 检查是否已初始化
function checkInitialized() {
  const initFile = path.join(__dirname, '..', 'data', 'init.json')
  if (fs.existsSync(initFile)) {
    const initData = JSON.parse(fs.readFileSync(initFile, 'utf8'))
    console.log(chalk.yellow('⚠️  Service has already been initialized!'))
    console.log(`   Initialized at: ${new Date(initData.initializedAt).toLocaleString()}`)
    console.log(`   Admin username: ${initData.adminUsername}`)
    console.log('\n To re-initialize, delete data/init.json and run this command again.')
    console.log(chalk.red('\n⚠️  Important:'))
    console.log('   1. Delete the init.json file, then run npm run setup')
    console.log(
      '   2. After generating new credentials, restart the service for them to take effect'
    )
    console.log('   3. Restart the service with npm run service:restart\n')
    return true
  }
  return false
}

if (require.main === module) {
  if (!checkInitialized()) {
    setup()
  }
}

module.exports = { setup, checkInitialized }
