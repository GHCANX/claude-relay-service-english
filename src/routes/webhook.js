const express = require('express')
const router = express.Router()
const logger = require('../utils/logger')
const webhookService = require('../services/webhookService')
const webhookConfigService = require('../services/webhookConfigService')
const { authenticateAdmin } = require('../middleware/auth')
const { getISOStringWithTimezone } = require('../utils/dateHelper')

// 获取webhook配置
router.get('/config', authenticateAdmin, async (req, res) => {
  try {
    const config = await webhookConfigService.getConfig()
    res.json({
      success: true,
      config
    })
  } catch (error) {
    logger.error('Failed to get webhook settings:', error)
    res.status(500).json({
      error: 'Internal server error',
      message: 'Failed to get webhook settings'
    })
  }
})

// 保存webhook配置
router.post('/config', authenticateAdmin, async (req, res) => {
  try {
    const config = await webhookConfigService.saveConfig(req.body)
    res.json({
      success: true,
      message: 'Webhook settings saved',
      config
    })
  } catch (error) {
    logger.error('Failed to save webhook settings:', error)
    res.status(500).json({
      error: 'Internal server error',
      message: error.message || 'Failed to save webhook settings'
    })
  }
})

// 添加webhook平台
router.post('/platforms', authenticateAdmin, async (req, res) => {
  try {
    const platform = await webhookConfigService.addPlatform(req.body)
    res.json({
      success: true,
      message: 'Webhook platform added',
      platform
    })
  } catch (error) {
    logger.error('Failed to add webhook platform:', error)
    res.status(500).json({
      error: 'Internal server error',
      message: error.message || 'Failed to add webhook platform'
    })
  }
})

// 更新webhook平台
router.put('/platforms/:id', authenticateAdmin, async (req, res) => {
  try {
    const platform = await webhookConfigService.updatePlatform(req.params.id, req.body)
    res.json({
      success: true,
      message: 'Webhook platform updated',
      platform
    })
  } catch (error) {
    logger.error('Failed to update webhook platform:', error)
    res.status(500).json({
      error: 'Internal server error',
      message: error.message || 'Failed to update webhook platform'
    })
  }
})

// 删除webhook平台
router.delete('/platforms/:id', authenticateAdmin, async (req, res) => {
  try {
    await webhookConfigService.deletePlatform(req.params.id)
    res.json({
      success: true,
      message: 'Webhook platform deleted'
    })
  } catch (error) {
    logger.error('Failed to delete webhook platform:', error)
    res.status(500).json({
      error: 'Internal server error',
      message: error.message || 'Failed to delete webhook platform'
    })
  }
})

// 切换webhook平台启用状态
router.post('/platforms/:id/toggle', authenticateAdmin, async (req, res) => {
  try {
    const platform = await webhookConfigService.togglePlatform(req.params.id)
    res.json({
      success: true,
      message: `Webhook platform has been ${platform.enabled ? 'Enable' : 'Disable'}`,
      platform
    })
  } catch (error) {
    logger.error('Failed to toggle webhook platform status:', error)
    res.status(500).json({
      error: 'Internal server error',
      message: error.message || 'Failed to toggle webhook platform status'
    })
  }
})

// 测试Webhook连通性
router.post('/test', authenticateAdmin, async (req, res) => {
  try {
    const {
      url,
      type = 'custom',
      secret,
      enableSign,
      deviceKey,
      serverUrl,
      level,
      sound,
      group,
      // SMTP 相关字段
      host,
      port,
      secure,
      user,
      pass,
      from,
      to,
      ignoreTLS,
      botToken,
      chatId,
      apiBaseUrl,
      proxyUrl
    } = req.body

    // Bark平台特殊处理
    if (type === 'bark') {
      if (!deviceKey) {
        return res.status(400).json({
          error: 'Missing device key',
          message: 'Please provide a Bark device key'
        })
      }

      // 验证服务器URL（如果提供）
      if (serverUrl) {
        try {
          new URL(serverUrl)
        } catch (urlError) {
          return res.status(400).json({
            error: 'Invalid server URL format',
            message: 'Please provide a valid Bark server URL'
          })
        }
      }

      logger.info(`🧪 Testing webhook: ${type} - Device Key: ${deviceKey.substring(0, 8)}...`)
    } else if (type === 'smtp') {
      // SMTP平台验证
      if (!host) {
        return res.status(400).json({
          error: 'Missing SMTP host',
          message: 'Please provide the SMTP server address'
        })
      }
      if (!user) {
        return res.status(400).json({
          error: 'Missing SMTP user',
          message: 'Please provide the SMTP username'
        })
      }
      if (!pass) {
        return res.status(400).json({
          error: 'Missing SMTP password',
          message: 'Please provide the SMTP password'
        })
      }
      if (!to) {
        return res.status(400).json({
          error: 'Missing recipient email',
          message: 'Please provide a recipient email'
        })
      }

      logger.info(`🧪 Testing webhook: ${type} - ${host}:${port || 587} -> ${to}`)
    } else if (type === 'telegram') {
      if (!botToken) {
        return res.status(400).json({
          error: 'Missing Telegram bot token',
          message: 'Please provide a Telegram bot Token'
        })
      }
      if (!chatId) {
        return res.status(400).json({
          error: 'Missing Telegram chat id',
          message: 'Please provide a Telegram Chat ID'
        })
      }

      if (apiBaseUrl) {
        try {
          const parsed = new URL(apiBaseUrl)
          if (!['http:', 'https:'].includes(parsed.protocol)) {
            return res.status(400).json({
              error: 'Invalid Telegram API base url protocol',
              message: 'Telegram API base URL only supports http or https'
            })
          }
        } catch (urlError) {
          return res.status(400).json({
            error: 'Invalid Telegram API base url',
            message: 'Please provide a valid Telegram API base URL'
          })
        }
      }

      if (proxyUrl) {
        try {
          const parsed = new URL(proxyUrl)
          const supportedProtocols = ['http:', 'https:', 'socks4:', 'socks4a:', 'socks5:']
          if (!supportedProtocols.includes(parsed.protocol)) {
            return res.status(400).json({
              error: 'Unsupported proxy protocol',
              message: 'Telegram proxy only supports http/https/socks protocols'
            })
          }
        } catch (urlError) {
          return res.status(400).json({
            error: 'Invalid proxy url',
            message: 'Please provide a valid proxy address'
          })
        }
      }

      logger.info(`🧪 Testing webhook: ${type} - Chat ID: ${chatId}`)
    } else {
      // 其他平台验证URL
      if (!url) {
        return res.status(400).json({
          error: 'Missing webhook URL',
          message: 'Please provide a webhook URL'
        })
      }

      // 验证URL格式
      try {
        new URL(url)
      } catch (urlError) {
        return res.status(400).json({
          error: 'Invalid URL format',
          message: 'Please provide a valid webhook URL'
        })
      }

      logger.info(`🧪 Testing webhook: ${type} - ${url}`)
    }

    // 创建临时平台配置
    const platform = {
      type,
      url,
      secret,
      enableSign,
      enabled: true,
      timeout: 10000
    }

    // 添加Bark特有字段
    if (type === 'bark') {
      platform.deviceKey = deviceKey
      platform.serverUrl = serverUrl
      platform.level = level
      platform.sound = sound
      platform.group = group
    } else if (type === 'smtp') {
      // 添加SMTP特有字段
      platform.host = host
      platform.port = port || 587
      platform.secure = secure || false
      platform.user = user
      platform.pass = pass
      platform.from = from
      platform.to = to
      platform.ignoreTLS = ignoreTLS || false
    } else if (type === 'telegram') {
      platform.botToken = botToken
      platform.chatId = chatId
      platform.apiBaseUrl = apiBaseUrl
      platform.proxyUrl = proxyUrl
    }

    const result = await webhookService.testWebhook(platform)

    const identifier = (() => {
      if (type === 'bark') {
        return `Device: ${deviceKey.substring(0, 8)}...`
      }
      if (type === 'smtp') {
        const recipients = Array.isArray(to) ? to.join(', ') : to
        return `${host}:${port || 587} -> ${recipients}`
      }
      if (type === 'telegram') {
        return `Chat ID: ${chatId}`
      }
      return url
    })()

    if (result.success) {
      logger.info(`✅ Webhook test succeeded: ${identifier}`)
      res.json({
        success: true,
        message: 'Webhook test succeeded',
        url: type === 'bark' ? undefined : url,
        deviceKey: type === 'bark' ? `${deviceKey.substring(0, 8)}...` : undefined
      })
    } else {
      logger.warn(`❌ Webhook test failed: ${identifier} - ${result.error}`)
      res.status(400).json({
        success: false,
        message: 'Webhook test failed',
        url: type === 'bark' ? undefined : url,
        deviceKey: type === 'bark' ? `${deviceKey.substring(0, 8)}...` : undefined,
        error: result.error
      })
    }
  } catch (error) {
    logger.error('❌ Webhook test error:', error)
    res.status(500).json({
      error: 'Internal server error',
      message: 'Webhook test failed'
    })
  }
})

// 手动触发测试通知
router.post('/test-notification', authenticateAdmin, async (req, res) => {
  try {
    const {
      type = 'test',
      accountId = 'test-account-id',
      accountName = 'Test account',
      platform = 'claude-oauth',
      status = 'test',
      errorCode = 'TEST_NOTIFICATION',
      reason = 'Manual test notification',
      message = 'This is a test notification message to verify that Webhook notifications work'
    } = req.body

    logger.info(`🧪 Sending test notification: ${type}`)

    // 先检查webhook配置
    const config = await webhookConfigService.getConfig()
    logger.debug(
      `Webhook config: enabled=${config.enabled}, platforms=${config.platforms?.length || 0}`
    )
    if (!config.enabled) {
      return res.status(400).json({
        success: false,
        message: 'Webhook notifications are not enabled, enable notifications in settings first'
      })
    }

    const enabledPlatforms = await webhookConfigService.getEnabledPlatforms()
    logger.info(`Found ${enabledPlatforms.length} enabled notification platforms`)

    if (enabledPlatforms.length === 0) {
      return res.status(400).json({
        success: false,
        message:
          'No notification platforms enabled, add and enable at least one notification platform first'
      })
    }

    const testData = {
      accountId,
      accountName,
      platform,
      status,
      errorCode,
      reason,
      message,
      timestamp: getISOStringWithTimezone(new Date())
    }

    const result = await webhookService.sendNotification(type, testData)

    // 如果没有返回结果，说明可能是配置问题
    if (!result) {
      return res.status(400).json({
        success: false,
        message: 'Webhook service returned no result, check the configuration and logs',
        enabledPlatforms: enabledPlatforms.length
      })
    }

    // 如果没有成功和失败的记录
    if (result.succeeded === 0 && result.failed === 0) {
      return res.status(400).json({
        success: false,
        message: 'No notifications were sent, check the notification type configuration',
        result,
        enabledPlatforms: enabledPlatforms.length
      })
    }

    if (result.failed > 0) {
      logger.warn(
        `⚠️ Test notification partially failed: ${result.succeeded} succeeded, ${result.failed} Failed`
      )
      return res.json({
        success: true,
        message: `Test notification partially succeeded: ${result.succeeded} platforms succeeded, ${result.failed} platforms failed`,
        data: testData,
        result
      })
    }

    logger.info(`✅ Test notification sent successfully to ${result.succeeded} platforms`)

    res.json({
      success: true,
      message: `Test notification sent successfully to ${result.succeeded} platforms`,
      data: testData,
      result
    })
  } catch (error) {
    logger.error('❌ Failed to send test notification:', error)
    res.status(500).json({
      error: 'Internal server error',
      message: `Failed to send test notification: ${error.message}`
    })
  }
})

module.exports = router
