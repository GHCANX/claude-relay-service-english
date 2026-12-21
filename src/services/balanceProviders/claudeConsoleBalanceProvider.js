const BaseBalanceProvider = require('./baseBalanceProvider')

class ClaudeConsoleBalanceProvider extends BaseBalanceProvider {
  constructor() {
    super('claude-console')
  }

  async queryBalance(account) {
    this.logger.debug(`Query Claude Console balance (fields): ${account?.id}`)
    return this.readQuotaFromFields(account)
  }
}

module.exports = ClaudeConsoleBalanceProvider
