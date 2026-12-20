#!/usr/bin/env node

const { Command } = require('commander')
const inquirer = require('inquirer')
const chalk = require('chalk')
const ora = require('ora')
const { table } = require('table')
const bcrypt = require('bcryptjs')
const fs = require('fs')
const path = require('path')

const redis = require('../src/models/redis')
const apiKeyService = require('../src/services/apiKeyService')
const claudeAccountService = require('../src/services/account/claudeAccountService')
const bedrockAccountService = require('../src/services/account/bedrockAccountService')

const program = new Command()

// 🎨 样式
const styles = {
  title: chalk.bold.blue,
  success: chalk.green,
  error: chalk.red,
  warning: chalk.yellow,
  info: chalk.cyan,
  dim: chalk.dim
}

// 🔧 初始化
async function initialize() {
  const spinner = ora('Connecting to Redis...').start()
  try {
    await redis.connect()
    spinner.succeed('Redis connected successfully')
  } catch (error) {
    spinner.fail('Redis connection failed')
    console.error(styles.error(error.message))
    process.exit(1)
  }
}

// 🔐 管理员账户管理
program
  .command('admin')
  .description('Admin account operations')
  .action(async () => {
    await initialize()

    // 直接执行创建初始管理员
    await createInitialAdmin()

    await redis.disconnect()
  })

// 🔑 API Key 管理
program
  .command('keys')
  .description('API Key management operations')
  .action(async () => {
    await initialize()

    const { action } = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'Select an action:',
        choices: [
          { name: '📋 View all API Keys', value: 'list' },
          { name: '🔧 Change API Key expiry', value: 'update-expiry' },
          { name: '🔄 Renew API Keys expiring soon', value: 'renew' },
          { name: '🗑️  Delete API Key', value: 'delete' }
        ]
      }
    ])

    switch (action) {
      case 'list':
        await listApiKeys()
        break
      case 'update-expiry':
        await updateApiKeyExpiry()
        break
      case 'renew':
        await renewApiKeys()
        break
      case 'delete':
        await deleteApiKey()
        break
    }

    await redis.disconnect()
  })

// 📊 系统状态
program
  .command('status')
  .description('View system status')
  .action(async () => {
    await initialize()

    const spinner = ora('Fetching system status...').start()

    try {
      const [, apiKeys, accounts] = await Promise.all([
        redis.getSystemStats(),
        apiKeyService.getAllApiKeysFast(),
        claudeAccountService.getAllAccounts()
      ])

      spinner.succeed('System status fetched successfully')

      console.log(styles.title('\n📊 System status overview\n'))

      const statusData = [
        ['Project', 'Quantity', 'Status'],
        ['API Keys', apiKeys.length, `${apiKeys.filter((k) => k.isActive).length} Active`],
        ['Claude account', accounts.length, `${accounts.filter((a) => a.isActive).length} Active`],
        [
          'Redis connection',
          redis.isConnected ? 'Connected' : 'Not connected',
          redis.isConnected ? '🟢' : '🔴'
        ],
        ['Uptime', `${Math.floor(process.uptime() / 60)} minutes`, '🕐']
      ]

      console.log(table(statusData))

      // 使用统计
      const totalTokens = apiKeys.reduce((sum, key) => sum + (key.usage?.total?.tokens || 0), 0)
      const totalRequests = apiKeys.reduce((sum, key) => sum + (key.usage?.total?.requests || 0), 0)

      console.log(styles.title('\n📈 Usage stats\n'))
      console.log(`Total token usage: ${styles.success(totalTokens.toLocaleString())}`)
      console.log(`Total requests: ${styles.success(totalRequests.toLocaleString())}`)
    } catch (error) {
      spinner.fail('Failed to get system status')
      console.error(styles.error(error.message))
    }

    await redis.disconnect()
  })

// ☁️ Bedrock 账户管理
program
  .command('bedrock')
  .description('Bedrock account management operations')
  .action(async () => {
    await initialize()

    const { action } = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: 'Select an action:',
        choices: [
          { name: '📋 View all Bedrock accounts', value: 'list' },
          { name: '➕ Create Bedrock account', value: 'create' },
          { name: '✏️  Edit Bedrock account', value: 'edit' },
          { name: '🔄 Toggle account status', value: 'toggle' },
          { name: '🧪 Test account connection', value: 'test' },
          { name: '🗑️  Delete account', value: 'delete' }
        ]
      }
    ])

    switch (action) {
      case 'list':
        await listBedrockAccounts()
        break
      case 'create':
        await createBedrockAccount()
        break
      case 'edit':
        await editBedrockAccount()
        break
      case 'toggle':
        await toggleBedrockAccount()
        break
      case 'test':
        await testBedrockAccount()
        break
      case 'delete':
        await deleteBedrockAccount()
        break
    }

    await redis.disconnect()
  })

// 实现具体功能函数

async function createInitialAdmin() {
  console.log(styles.title('\n🔐 Create initial admin account\n'))

  // 检查是否已存在 init.json
  const initFilePath = path.join(__dirname, '..', 'data', 'init.json')
  if (fs.existsSync(initFilePath)) {
    const existingData = JSON.parse(fs.readFileSync(initFilePath, 'utf8'))
    console.log(styles.warning('⚠️  Existing admin account detected!'))
    console.log(`   Username: ${existingData.adminUsername}`)
    console.log(`   Created at: ${new Date(existingData.initializedAt).toLocaleString()}`)

    const { overwrite } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'overwrite',
        message: 'Overwrite the existing admin account?',
        default: false
      }
    ])

    if (!overwrite) {
      console.log(styles.info('ℹ️  Creation cancelled'))
      return
    }
  }

  const adminData = await inquirer.prompt([
    {
      type: 'input',
      name: 'username',
      message: 'Username:',
      default: 'admin',
      validate: (input) => input.length >= 3 || 'Username must be at least 3 characters'
    },
    {
      type: 'password',
      name: 'password',
      message: 'Password:',
      validate: (input) => input.length >= 8 || 'Password must be at least 8 characters'
    },
    {
      type: 'password',
      name: 'confirmPassword',
      message: 'Confirm password:',
      validate: (input, answers) => input === answers.password || 'Passwords do not match'
    }
  ])

  const spinner = ora('Creating admin account...').start()

  try {
    // 1. 先更新 init.json（唯一真实数据源）
    const initData = {
      initializedAt: new Date().toISOString(),
      adminUsername: adminData.username,
      adminPassword: adminData.password, // 保存明文密码
      version: '1.0.0',
      updatedAt: new Date().toISOString()
    }

    // 确保 data 目录存在
    const dataDir = path.join(__dirname, '..', 'data')
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true })
    }

    // 写入文件
    fs.writeFileSync(initFilePath, JSON.stringify(initData, null, 2))

    // 2. 再更新 Redis 缓存
    const passwordHash = await bcrypt.hash(adminData.password, 12)

    const credentials = {
      username: adminData.username,
      passwordHash,
      createdAt: new Date().toISOString(),
      lastLogin: null,
      updatedAt: new Date().toISOString()
    }

    await redis.setSession('admin_credentials', credentials, 0) // 永不过期

    spinner.succeed('Admin account created successfully')
    console.log(`${styles.success('✅')} Username: ${adminData.username}`)
    console.log(`${styles.success('✅')} Password: ${adminData.password}`)
    console.log(`${styles.info('ℹ️')} Keep your login credentials safe`)
    console.log(`${styles.info('ℹ️')} Credentials saved to: ${initFilePath}`)
    console.log(
      `${styles.warning('⚠️')} If the service is running, restart it to load the new credentials`
    )
  } catch (error) {
    spinner.fail('Failed to create admin account')
    console.error(styles.error(error.message))
  }
}

// API Key 管理功能
async function listApiKeys() {
  const spinner = ora('Fetching API Keys...').start()

  try {
    const apiKeys = await apiKeyService.getAllApiKeysFast()
    spinner.succeed(`Found ${apiKeys.length} API Keys`)

    if (apiKeys.length === 0) {
      console.log(styles.warning('No API Keys found'))
      return
    }

    const tableData = [['Name', 'API Key', 'Status', 'Expiry time', 'Usage', 'Token limit']]

    apiKeys.forEach((key) => {
      const now = new Date()
      const expiresAt = key.expiresAt ? new Date(key.expiresAt) : null
      let expiryStatus = 'Never expires'

      if (expiresAt) {
        if (expiresAt < now) {
          expiryStatus = styles.error(`Expired (${expiresAt.toLocaleDateString()})`)
        } else {
          const daysLeft = Math.ceil((expiresAt - now) / (1000 * 60 * 60 * 24))
          if (daysLeft <= 7) {
            expiryStatus = styles.warning(
              `${daysLeft} days until expiry (${expiresAt.toLocaleDateString()})`
            )
          } else {
            expiryStatus = styles.success(`${expiresAt.toLocaleDateString()}`)
          }
        }
      }

      tableData.push([
        key.name,
        key.maskedKey || '-',
        key.isActive ? '🟢 Active' : '🔴 Deactivate',
        expiryStatus,
        `${(key.usage?.total?.tokens || 0).toLocaleString()}`,
        key.tokenLimit ? key.tokenLimit.toLocaleString() : 'Unlimited'
      ])
    })

    console.log(styles.title('\n🔑 API Keys list:\n'))
    console.log(table(tableData))
  } catch (error) {
    spinner.fail('Failed to get API Keys')
    console.error(styles.error(error.message))
  }
}

async function updateApiKeyExpiry() {
  try {
    // 获取所有 API Keys
    const apiKeys = await apiKeyService.getAllApiKeysFast()

    if (apiKeys.length === 0) {
      console.log(styles.warning('No API Keys found'))
      return
    }

    // 选择要修改的 API Key
    const { selectedKey } = await inquirer.prompt([
      {
        type: 'list',
        name: 'selectedKey',
        message: 'Select the API Key to modify:',
        choices: apiKeys.map((key) => ({
          name: `${key.name} (${key.maskedKey || key.id.substring(0, 8)}) - ${key.expiresAt ? new Date(key.expiresAt).toLocaleDateString() : 'Never expires'}`,
          value: key
        }))
      }
    ])

    console.log(`\n Current API Key: ${selectedKey.name}`)
    console.log(
      `Current expiry time: ${selectedKey.expiresAt ? new Date(selectedKey.expiresAt).toLocaleString() : 'Never expires'}`
    )

    // 选择新的过期时间
    const { expiryOption } = await inquirer.prompt([
      {
        type: 'list',
        name: 'expiryOption',
        message: 'Choose a new expiry time:',
        choices: [
          { name: '⏰ In 1 minute (for testing)', value: '1m' },
          { name: '⏰ In 1 hour (for testing)', value: '1h' },
          { name: '📅 In 1 day', value: '1d' },
          { name: '📅 In 7 days', value: '7d' },
          { name: '📅 In 30 days', value: '30d' },
          { name: '📅 In 90 days', value: '90d' },
          { name: '📅 In 365 days', value: '365d' },
          { name: '♾️  Never expires', value: 'never' },
          { name: '🎯 Custom date and time', value: 'custom' }
        ]
      }
    ])

    let newExpiresAt = null

    if (expiryOption === 'never') {
      newExpiresAt = null
    } else if (expiryOption === 'custom') {
      const { customDate, customTime } = await inquirer.prompt([
        {
          type: 'input',
          name: 'customDate',
          message: 'Enter date (YYYY-MM-DD):',
          default: new Date().toISOString().split('T')[0],
          validate: (input) => {
            const date = new Date(input)
            return !isNaN(date.getTime()) || 'Enter a valid date format'
          }
        },
        {
          type: 'input',
          name: 'customTime',
          message: 'Enter time (HH:MM):',
          default: '00:00',
          validate: (input) => /^\d{2}:\d{2}$/.test(input) || 'Enter a valid time format (HH:MM)'
        }
      ])

      newExpiresAt = new Date(`${customDate}T${customTime}:00`).toISOString()
    } else {
      // 计算新的过期时间
      const now = new Date()
      const durations = {
        '1m': 60 * 1000,
        '1h': 60 * 60 * 1000,
        '1d': 24 * 60 * 60 * 1000,
        '7d': 7 * 24 * 60 * 60 * 1000,
        '30d': 30 * 24 * 60 * 60 * 1000,
        '90d': 90 * 24 * 60 * 60 * 1000,
        '365d': 365 * 24 * 60 * 60 * 1000
      }

      newExpiresAt = new Date(now.getTime() + durations[expiryOption]).toISOString()
    }

    // 确认修改
    const confirmMsg = newExpiresAt
      ? `Confirm changing the expiry time to: ${new Date(newExpiresAt).toLocaleString()}?`
      : 'Confirm setting to never expire?'

    const { confirmed } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirmed',
        message: confirmMsg,
        default: true
      }
    ])

    if (!confirmed) {
      console.log(styles.info('Edit cancelled'))
      return
    }

    // 执行修改
    const spinner = ora('Changing expiry time...').start()

    try {
      await apiKeyService.updateApiKey(selectedKey.id, { expiresAt: newExpiresAt })
      spinner.succeed('Expiry time changed successfully')

      console.log(styles.success(`\n✅ API Key "${selectedKey.name}" expiry time updated`))
      console.log(
        `New expiry time: ${newExpiresAt ? new Date(newExpiresAt).toLocaleString() : 'Never expires'}`
      )
    } catch (error) {
      spinner.fail('Change failed')
      console.error(styles.error(error.message))
    }
  } catch (error) {
    console.error(styles.error('Operation failed:', error.message))
  }
}

async function renewApiKeys() {
  const spinner = ora('Looking for API Keys expiring soon...').start()

  try {
    const apiKeys = await apiKeyService.getAllApiKeysFast()
    const now = new Date()
    const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

    // 筛选即将过期的 Keys（7天内）
    const expiringKeys = apiKeys.filter((key) => {
      if (!key.expiresAt) {
        return false
      }
      const expiresAt = new Date(key.expiresAt)
      return expiresAt > now && expiresAt <= sevenDaysLater
    })

    spinner.stop()

    if (expiringKeys.length === 0) {
      console.log(styles.info('No API Keys expiring soon (within 7 days)'))
      return
    }

    console.log(styles.warning(`\n Found ${expiringKeys.length} API Keys expiring soon:\n`))

    expiringKeys.forEach((key, index) => {
      const daysLeft = Math.ceil((new Date(key.expiresAt) - now) / (1000 * 60 * 60 * 24))
      console.log(
        `${index + 1}. ${key.name} - ${daysLeft} days until expiry (${new Date(key.expiresAt).toLocaleDateString()})`
      )
    })

    const { renewOption } = await inquirer.prompt([
      {
        type: 'list',
        name: 'renewOption',
        message: 'Choose renewal method:',
        choices: [
          { name: '📅 Renew all by 30 days', value: 'all30' },
          { name: '📅 Renew all by 90 days', value: 'all90' },
          { name: '🎯 Renew one by one', value: 'individual' }
        ]
      }
    ])

    if (renewOption.startsWith('all')) {
      const days = renewOption === 'all30' ? 30 : 90
      const renewSpinner = ora(`Renewing all API Keys ${days} days...`).start()

      for (const key of expiringKeys) {
        try {
          const newExpiresAt = new Date(
            new Date(key.expiresAt).getTime() + days * 24 * 60 * 60 * 1000
          ).toISOString()
          await apiKeyService.updateApiKey(key.id, { expiresAt: newExpiresAt })
        } catch (error) {
          renewSpinner.fail(`Renew ${key.name} Failed: ${error.message}`)
        }
      }

      renewSpinner.succeed(`Renewed successfully ${expiringKeys.length} API Keys`)
    } else {
      // 逐个选择续期
      for (const key of expiringKeys) {
        console.log(`\n Handling: ${key.name}`)

        const { action } = await inquirer.prompt([
          {
            type: 'list',
            name: 'action',
            message: 'Select an action:',
            choices: [
              { name: 'Renew 30 days', value: '30' },
              { name: 'Renew 90 days', value: '90' },
              { name: 'Skip', value: 'skip' }
            ]
          }
        ])

        if (action !== 'skip') {
          const days = parseInt(action)
          const newExpiresAt = new Date(
            new Date(key.expiresAt).getTime() + days * 24 * 60 * 60 * 1000
          ).toISOString()

          try {
            await apiKeyService.updateApiKey(key.id, { expiresAt: newExpiresAt })
            console.log(styles.success(`✅ Renewed ${days} days`))
          } catch (error) {
            console.log(styles.error(`❌ Renewal failed: ${error.message}`))
          }
        }
      }
    }
  } catch (error) {
    spinner.fail('Operation failed')
    console.error(styles.error(error.message))
  }
}

async function deleteApiKey() {
  try {
    const apiKeys = await apiKeyService.getAllApiKeysFast()

    if (apiKeys.length === 0) {
      console.log(styles.warning('No API Keys found'))
      return
    }

    const { selectedKeys } = await inquirer.prompt([
      {
        type: 'checkbox',
        name: 'selectedKeys',
        message: 'Select the API Keys to delete (space to select, Enter to confirm):',
        choices: apiKeys.map((key) => ({
          name: `${key.name} (${key.maskedKey || key.id.substring(0, 8)})`,
          value: key.id
        }))
      }
    ])

    if (selectedKeys.length === 0) {
      console.log(styles.info('No API Key selected'))
      return
    }

    const { confirmed } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirmed',
        message: styles.warning(`Confirm delete ${selectedKeys.length} API Keys?`),
        default: false
      }
    ])

    if (!confirmed) {
      console.log(styles.info('Deletion cancelled'))
      return
    }

    const spinner = ora('Deleting API Keys...').start()
    let successCount = 0

    for (const keyId of selectedKeys) {
      try {
        await apiKeyService.deleteApiKey(keyId)
        successCount++
      } catch (error) {
        spinner.fail(`Delete failed: ${error.message}`)
      }
    }

    spinner.succeed(`Deleted successfully ${successCount}/${selectedKeys.length} API Keys`)
  } catch (error) {
    console.error(styles.error('Delete failed:', error.message))
  }
}

// async function listClaudeAccounts() {
//   const spinner = ora('正在获取 Claude 账户...').start();

//   try {
//     const accounts = await claudeAccountService.getAllAccounts();
//     spinner.succeed(`找到 ${accounts.length} 个 Claude 账户`);

//     if (accounts.length === 0) {
//       console.log(styles.warning('没有找到任何 Claude 账户'));
//       return;
//     }

//     const tableData = [
//       ['ID', '名称', '邮箱', '状态', '代理', '最后使用']
//     ];

//     accounts.forEach(account => {
//       tableData.push([
//         account.id.substring(0, 8) + '...',
//         account.name,
//         account.email || '-',
//         account.isActive ? (account.status === 'active' ? '🟢 活跃' : '🟡 待激活') : '🔴 停用',
//         account.proxy ? '🌐 是' : '-',
//         account.lastUsedAt ? new Date(account.lastUsedAt).toLocaleDateString() : '-'
//       ]);
//     });

//     console.log('\n🏢 Claude 账户列表:\n');
//     console.log(table(tableData));

//   } catch (error) {
//     spinner.fail('获取 Claude 账户失败');
//     console.error(styles.error(error.message));
//   }
// }

// ☁️ Bedrock 账户管理函数

async function listBedrockAccounts() {
  const spinner = ora('Fetching Bedrock accounts...').start()

  try {
    const result = await bedrockAccountService.getAllAccounts()
    if (!result.success) {
      throw new Error(result.error)
    }

    const accounts = result.data
    spinner.succeed(`Found ${accounts.length} Bedrock accounts`)

    if (accounts.length === 0) {
      console.log(styles.warning('No Bedrock accounts found'))
      return
    }

    const tableData = [['ID', 'Name', 'Region', 'Model', 'Status', 'Credential type', 'Created at']]

    accounts.forEach((account) => {
      tableData.push([
        `${account.id.substring(0, 8)}...`,
        account.name,
        account.region,
        account.defaultModel?.split('.').pop() || 'default',
        account.isActive
          ? account.schedulable
            ? '🟢 Active'
            : '🟡 Not schedulable'
          : '🔴 Deactivate',
        account.credentialType,
        account.createdAt ? new Date(account.createdAt).toLocaleDateString() : '-'
      ])
    })

    console.log('\n☁️ Bedrock accounts:\n')
    console.log(table(tableData))
  } catch (error) {
    spinner.fail('Failed to get Bedrock accounts')
    console.error(styles.error(error.message))
  }
}

async function createBedrockAccount() {
  console.log(styles.title('\n➕ Create Bedrock account\n'))

  const questions = [
    {
      type: 'input',
      name: 'name',
      message: 'Account name:',
      validate: (input) => input.trim() !== ''
    },
    {
      type: 'input',
      name: 'description',
      message: 'Description (optional):'
    },
    {
      type: 'list',
      name: 'region',
      message: 'Select AWS region:',
      choices: [
        { name: 'us-east-1 (N. Virginia)', value: 'us-east-1' },
        { name: 'us-west-2 (Oregon)', value: 'us-west-2' },
        { name: 'eu-west-1 (Ireland)', value: 'eu-west-1' },
        { name: 'ap-southeast-1 (Singapore)', value: 'ap-southeast-1' }
      ]
    },
    {
      type: 'list',
      name: 'credentialType',
      message: 'Credential type:',
      choices: [
        { name: 'Default credential chain (environment variables/AWS config)', value: 'default' },
        { name: 'Access Key', value: 'access_key' },
        { name: 'Bearer Token (API Key)', value: 'bearer_token' }
      ]
    }
  ]

  // 根据凭证类型添加额外问题
  const answers = await inquirer.prompt(questions)

  if (answers.credentialType === 'access_key') {
    const credQuestions = await inquirer.prompt([
      {
        type: 'input',
        name: 'accessKeyId',
        message: 'AWS Access Key ID:',
        validate: (input) => input.trim() !== ''
      },
      {
        type: 'password',
        name: 'secretAccessKey',
        message: 'AWS Secret Access Key:',
        validate: (input) => input.trim() !== ''
      },
      {
        type: 'input',
        name: 'sessionToken',
        message: 'Session Token (optional, for temporary credentials):'
      }
    ])

    answers.awsCredentials = {
      accessKeyId: credQuestions.accessKeyId,
      secretAccessKey: credQuestions.secretAccessKey
    }

    if (credQuestions.sessionToken) {
      answers.awsCredentials.sessionToken = credQuestions.sessionToken
    }
  }

  const spinner = ora('Creating Bedrock account...').start()

  try {
    const result = await bedrockAccountService.createAccount(answers)

    if (!result.success) {
      throw new Error(result.error)
    }

    spinner.succeed('Bedrock account created successfully')
    console.log(styles.success(`Account ID: ${result.data.id}`))
    console.log(styles.info(`Name: ${result.data.name}`))
    console.log(styles.info(`Region: ${result.data.region}`))
  } catch (error) {
    spinner.fail('Failed to create Bedrock account')
    console.error(styles.error(error.message))
  }
}

async function testBedrockAccount() {
  const spinner = ora('Fetching Bedrock accounts...').start()

  try {
    const result = await bedrockAccountService.getAllAccounts()
    if (!result.success || result.data.length === 0) {
      spinner.fail('No Bedrock accounts to test')
      return
    }

    spinner.succeed('Account list fetched successfully')

    const choices = result.data.map((account) => ({
      name: `${account.name} (${account.region})`,
      value: account.id
    }))

    const { accountId } = await inquirer.prompt([
      {
        type: 'list',
        name: 'accountId',
        message: 'Select the account to test:',
        choices
      }
    ])

    const testSpinner = ora('Testing account connection...').start()

    const testResult = await bedrockAccountService.testAccount(accountId)

    if (testResult.success) {
      testSpinner.succeed('Account connection test succeeded')
      console.log(styles.success(`Status: ${testResult.data.status}`))
      console.log(styles.info(`Region: ${testResult.data.region}`))
      console.log(styles.info(`Available model count: ${testResult.data.modelsCount || 'N/A'}`))
    } else {
      testSpinner.fail('Account connection test failed')
      console.error(styles.error(testResult.error))
    }
  } catch (error) {
    spinner.fail('An error occurred during the test')
    console.error(styles.error(error.message))
  }
}

async function toggleBedrockAccount() {
  const spinner = ora('Fetching Bedrock accounts...').start()

  try {
    const result = await bedrockAccountService.getAllAccounts()
    if (!result.success || result.data.length === 0) {
      spinner.fail('No Bedrock accounts to operate on')
      return
    }

    spinner.succeed('Account list fetched successfully')

    const choices = result.data.map((account) => ({
      name: `${account.name} (${account.isActive ? '🟢 Active' : '🔴 Deactivate'})`,
      value: account.id
    }))

    const { accountId } = await inquirer.prompt([
      {
        type: 'list',
        name: 'accountId',
        message: 'Select the account to toggle:',
        choices
      }
    ])

    const toggleSpinner = ora('Toggling account status...').start()

    // 获取当前状态
    const accountResult = await bedrockAccountService.getAccount(accountId)
    if (!accountResult.success) {
      throw new Error('Unable to get account info')
    }

    const newStatus = !accountResult.data.isActive
    const updateResult = await bedrockAccountService.updateAccount(accountId, {
      isActive: newStatus
    })

    if (updateResult.success) {
      toggleSpinner.succeed('Account status toggled successfully')
      console.log(styles.success(`New status: ${newStatus ? '🟢 Active' : '🔴 Deactivate'}`))
    } else {
      throw new Error(updateResult.error)
    }
  } catch (error) {
    spinner.fail('Failed to toggle account status')
    console.error(styles.error(error.message))
  }
}

async function editBedrockAccount() {
  const spinner = ora('Fetching Bedrock accounts...').start()

  try {
    const result = await bedrockAccountService.getAllAccounts()
    if (!result.success || result.data.length === 0) {
      spinner.fail('No Bedrock accounts to edit')
      return
    }

    spinner.succeed('Account list fetched successfully')

    const choices = result.data.map((account) => ({
      name: `${account.name} (${account.region})`,
      value: account.id
    }))

    const { accountId } = await inquirer.prompt([
      {
        type: 'list',
        name: 'accountId',
        message: 'Select the account to edit:',
        choices
      }
    ])

    const accountResult = await bedrockAccountService.getAccount(accountId)
    if (!accountResult.success) {
      throw new Error('Unable to get account info')
    }

    const account = accountResult.data

    const updates = await inquirer.prompt([
      {
        type: 'input',
        name: 'name',
        message: 'Account name:',
        default: account.name
      },
      {
        type: 'input',
        name: 'description',
        message: 'Description:',
        default: account.description
      },
      {
        type: 'number',
        name: 'priority',
        message: 'Priority (1-100):',
        default: account.priority,
        validate: (input) => input >= 1 && input <= 100
      }
    ])

    const updateSpinner = ora('Updating account...').start()

    const updateResult = await bedrockAccountService.updateAccount(accountId, updates)

    if (updateResult.success) {
      updateSpinner.succeed('Account updated successfully')
    } else {
      throw new Error(updateResult.error)
    }
  } catch (error) {
    spinner.fail('Failed to edit account')
    console.error(styles.error(error.message))
  }
}

async function deleteBedrockAccount() {
  const spinner = ora('Fetching Bedrock accounts...').start()

  try {
    const result = await bedrockAccountService.getAllAccounts()
    if (!result.success || result.data.length === 0) {
      spinner.fail('No Bedrock accounts to delete')
      return
    }

    spinner.succeed('Account list fetched successfully')

    const choices = result.data.map((account) => ({
      name: `${account.name} (${account.region})`,
      value: { id: account.id, name: account.name }
    }))

    const { account } = await inquirer.prompt([
      {
        type: 'list',
        name: 'account',
        message: 'Select the account to delete:',
        choices
      }
    ])

    const { confirm } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirm',
        message: `Are you sure you want to delete account "${account.name}" ? This action cannot be undone!`,
        default: false
      }
    ])

    if (!confirm) {
      console.log(styles.info('Deletion cancelled'))
      return
    }

    const deleteSpinner = ora('Deleting account...').start()

    const deleteResult = await bedrockAccountService.deleteAccount(account.id)

    if (deleteResult.success) {
      deleteSpinner.succeed('Account deleted successfully')
    } else {
      throw new Error(deleteResult.error)
    }
  } catch (error) {
    spinner.fail('Failed to delete account')
    console.error(styles.error(error.message))
  }
}

// 程序信息
program
  .name('claude-relay-cli')
  .description('Claude Relay Service command-line management tool')
  .version('1.0.0')

// 解析命令行参数
program.parse()

// 如果没有提供命令，显示帮助
if (!process.argv.slice(2).length) {
  console.log(styles.title('🚀 Claude Relay Service CLI\n'))
  console.log('Manage the service with the following commands:\n')
  console.log('  claude-relay-cli admin         - Create the initial admin account')
  console.log(
    '  claude-relay-cli keys          - API Key management (view/change expiry/renew/delete)'
  )
  console.log(
    '  claude-relay-cli bedrock       - Bedrock account management (create/view/edit/test/delete)'
  )
  console.log('  claude-relay-cli status        - View system status')
  console.log('\n Use --help for detailed help')
}
