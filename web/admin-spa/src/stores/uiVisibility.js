import { defineStore } from 'pinia'
import { ref } from 'vue'

import { getUiVisibilityApi, updateUiVisibilityApi } from '@/utils/http_apis'

// Elements of the admin UI that can be hidden from Settings → Display.
// Keys must match the ids used in TabBar.vue, DashboardView.vue and AccountsView.vue.
export const UI_VISIBILITY_CATALOG = [
  {
    group: 'tabs',
    title: 'Navigation tabs',
    description: 'Tabs in the top navigation bar. System settings is always shown.',
    items: [
      { key: 'dashboard', label: 'Dashboard' },
      { key: 'apiKeys', label: 'API Keys' },
      { key: 'accounts', label: 'Account management' },
      { key: 'requestDetails', label: 'Request details' },
      { key: 'quotaCards', label: 'Quota card' },
      { key: 'userManagement', label: 'User management (LDAP only)' }
    ]
  },
  {
    group: 'dashboard',
    title: 'Dashboard tiles',
    description: 'Cards, charts and sections on the Dashboard.',
    items: [
      { key: 'totalApiKeys', label: 'Total API Keys' },
      { key: 'serviceAccounts', label: 'Service account' },
      { key: 'todayRequests', label: 'Today requests' },
      { key: 'systemStatus', label: 'System status' },
      { key: 'accountBalance', label: 'Account balance/quota' },
      { key: 'lowBalanceAccounts', label: 'Low-balance accounts' },
      { key: 'todayTokens', label: 'Today tokens' },
      { key: 'totalTokens', label: 'Total token consumption' },
      { key: 'liveRpm', label: 'Live RPM' },
      { key: 'liveTpm', label: 'Live TPM' },
      { key: 'modelStats', label: 'Model usage (distribution chart and stats)' },
      { key: 'tokenTrend', label: 'Token usage trend chart' },
      { key: 'apiKeysTrend', label: 'API Keys usage trend chart' },
      { key: 'accountsTrend', label: 'Account usage trend chart' }
    ]
  },
  {
    group: 'accountColumns',
    title: 'Account management columns',
    description: 'Columns in the account table (desktop view). Name and Actions are always shown.',
    items: [
      { key: 'platform', label: 'Platform/Type' },
      { key: 'status', label: 'Status' },
      { key: 'todayUsage', label: 'Today usage' },
      { key: 'balance', label: 'Balance/Quota' },
      { key: 'sessionWindow', label: 'Session window' },
      { key: 'lastUsed', label: 'Last used' },
      { key: 'priority', label: 'Priority' },
      { key: 'proxy', label: 'Proxy' },
      { key: 'expiresAt', label: 'Expiry time' }
    ]
  }
]

const emptyHidden = () => ({ tabs: [], dashboard: [], accountColumns: [] })

export const useUiVisibilityStore = defineStore('uiVisibility', () => {
  const hidden = ref(emptyHidden())
  const loaded = ref(false)
  const saving = ref(false)

  const applyHidden = (data) => {
    hidden.value = { ...emptyHidden(), ...(data?.hidden || {}) }
  }

  const load = async (force = false) => {
    if (loaded.value && !force) return
    const res = await getUiVisibilityApi()
    if (res?.success) {
      applyHidden(res.data)
      loaded.value = true
    }
    return res
  }

  const save = async (nextHidden) => {
    saving.value = true
    try {
      const res = await updateUiVisibilityApi({ hidden: nextHidden })
      if (res?.success) applyHidden(res.data)
      return res
    } finally {
      saving.value = false
    }
  }

  const isHidden = (group, key) => hidden.value[group]?.includes(key) || false
  const isVisible = (group, key) => !isHidden(group, key)

  return { hidden, loaded, saving, load, save, isHidden, isVisible }
})
