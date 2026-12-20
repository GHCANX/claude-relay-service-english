const BaseBalanceProvider = require('./baseBalanceProvider')

class GenericBalanceProvider extends BaseBalanceProvider {
  constructor(platform) {
    super(platform)
  }

  async queryBalance(account) {
    this.logger.debug(`${this.platform} No dedicated balance API yet, using fallback strategy`)

    if (account && Object.prototype.hasOwnProperty.call(account, 'dailyQuota')) {
      return this.readQuotaFromFields(account)
    }

    return {
      balance: null,
      currency: 'USD',
      queryMethod: 'local'
    }
  }
}

module.exports = GenericBalanceProvider
