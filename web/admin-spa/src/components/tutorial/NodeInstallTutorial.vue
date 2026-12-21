<template>
  <div class="mb-4 sm:mb-10 sm:mb-6">
    <h4
      class="mb-3 flex items-center text-lg font-semibold text-gray-800 dark:text-gray-300 sm:mb-4 sm:text-xl"
    >
      <span
        class="mr-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 text-xs font-bold text-white sm:mr-3 sm:h-8 sm:w-8 sm:text-sm"
        >{{ stepNumber }}</span
      >
      Install Node.js
    </h4>
    <p class="mb-4 text-sm text-gray-600 dark:text-gray-400 sm:mb-4 sm:mb-6 sm:text-base">
      {{ toolName }} requires Node.js to run.
    </p>

    <!-- Windows -->
    <div v-if="platform === 'windows'" class="node-install-section">
      <div
        class="mb-4 rounded-xl border border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 dark:border-blue-500/40 dark:from-blue-950/30 dark:to-indigo-950/30 sm:mb-6 sm:p-6"
      >
        <h5
          class="mb-2 flex items-center text-base font-semibold text-gray-800 dark:text-gray-200 sm:mb-3 sm:text-lg"
        >
          <i class="fab fa-windows mr-2 text-blue-600" />
          Windows installation
        </h5>
        <div class="mb-3 sm:mb-4">
          <p class="mb-2 text-sm text-gray-700 dark:text-gray-300 sm:mb-3 sm:text-base">
            Method 1: Download from the official site (recommended)
          </p>
          <ol
            class="ml-2 list-inside list-decimal space-y-1 text-xs text-gray-600 dark:text-gray-400 sm:ml-4 sm:space-y-2 sm:text-sm"
          >
            <li>
              Open in browser
              <code
                class="rounded bg-gray-100 px-1 py-1 text-xs dark:bg-gray-800 dark:text-yellow-400 sm:px-2 sm:text-sm"
                >https://nodejs.org/</code
              >
            </li>
            <li>Click "LTS" version to download (LTS recommended)</li>
            <li>
              After downloading, double-click
              <code
                class="rounded bg-gray-100 px-1 py-1 text-xs dark:bg-gray-800 dark:text-yellow-400 sm:px-2 sm:text-sm"
                >.msi</code
              >
              file
            </li>
            <li>Follow the install wizard, the default settings are fine</li>
          </ol>
        </div>
        <div class="mb-3 sm:mb-4">
          <p class="mb-2 text-sm text-gray-700 dark:text-gray-300 sm:mb-3 sm:text-base">
            Method 2: Using a package manager
          </p>
          <p class="mb-2 text-xs text-gray-600 dark:text-gray-400 sm:text-sm">
            If you have Chocolatey or Scoop installed, you can install from the command line:
          </p>
          <div
            class="overflow-x-auto rounded-lg bg-gray-900 p-3 font-mono text-xs text-green-400 dark:border dark:border-gray-700 dark:bg-gray-900 sm:p-4 sm:text-sm"
          >
            <div class="mb-2"># Using Chocolatey</div>
            <div class="whitespace-nowrap text-gray-300">choco install nodejs</div>
            <div class="mb-2 mt-3"># Or use Scoop</div>
            <div class="whitespace-nowrap text-gray-300">scoop install nodejs</div>
          </div>
        </div>
        <div
          class="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-500/40 dark:bg-blue-950/30 sm:p-4"
        >
          <h6 class="mb-2 text-sm font-medium text-blue-800 dark:text-blue-300 sm:text-base">
            Windows notes
          </h6>
          <ul class="space-y-1 text-xs text-blue-700 dark:text-blue-300 sm:text-sm">
            <li>• PowerShell is recommended over CMD</li>
            <li>• If you hit permission issues, try running as administrator</li>
            <li>• Some antivirus software may raise false alarms; add it to the allowlist</li>
          </ul>
        </div>
      </div>
      <VerifyInstall terminal="PowerShell or CMD" />
    </div>

    <!-- macOS -->
    <div v-else-if="platform === 'macos'" class="node-install-section">
      <div
        class="mb-4 rounded-xl border border-gray-200 bg-gradient-to-r from-gray-50 to-gray-50 p-4 dark:border-gray-700 dark:from-gray-800 dark:to-gray-800 sm:mb-6 sm:p-6"
      >
        <h5
          class="mb-2 flex items-center text-base font-semibold text-gray-800 dark:text-gray-200 sm:mb-3 sm:text-lg"
        >
          <i class="fab fa-apple mr-2 text-gray-700 dark:text-gray-400" />
          macOS installation
        </h5>
        <div class="mb-4">
          <p class="mb-3 text-gray-700 dark:text-gray-300">
            Method 1: Using Homebrew (recommended)
          </p>
          <p class="mb-2 text-xs text-gray-600 dark:text-gray-400 sm:text-sm">
            If you already have Homebrew, installing Node.js with it is easier:
          </p>
          <div
            class="overflow-x-auto rounded-lg bg-gray-900 p-3 font-mono text-xs text-green-400 dark:border dark:border-gray-700 dark:bg-gray-900 sm:p-4 sm:text-sm"
          >
            <div class="mb-2"># Update Homebrew</div>
            <div class="whitespace-nowrap text-gray-300">brew update</div>
            <div class="mb-2 mt-3"># Install Node.js</div>
            <div class="whitespace-nowrap text-gray-300">brew install node</div>
          </div>
        </div>
        <div class="mb-4">
          <p class="mb-3 text-gray-700 dark:text-gray-300">
            Method 2: Download from the official site
          </p>
          <ol
            class="ml-2 list-inside list-decimal space-y-1 text-xs text-gray-600 dark:text-gray-400 sm:ml-4 sm:space-y-2 sm:text-sm"
          >
            <li>
              Visit
              <code
                class="rounded bg-gray-100 px-1 py-1 text-xs dark:bg-gray-700 sm:px-2 sm:text-sm"
                >https://nodejs.org/</code
              >
            </li>
            <li>Download the LTS version for macOS</li>
            <li>
              Open the downloaded
              <code
                class="rounded bg-gray-100 px-1 py-1 text-xs dark:bg-gray-700 sm:px-2 sm:text-sm"
                >.pkg</code
              >
              file
            </li>
            <li>Follow the installer instructions to complete installation</li>
          </ol>
        </div>
        <div
          class="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-600 dark:bg-gray-800 sm:p-4"
        >
          <h6 class="mb-2 text-sm font-medium text-gray-800 dark:text-gray-300 sm:text-base">
            macOS notes
          </h6>
          <ul class="space-y-1 text-xs text-gray-700 dark:text-gray-300 sm:text-sm">
            <li>
              • If you hit permission issues, you may need to use
              <code class="rounded bg-gray-200 px-1 text-xs dark:bg-gray-700 sm:text-sm">sudo</code>
            </li>
            <li>• On first run you may need to allow it in System Preferences</li>
            <li>• Terminal or iTerm2 is recommended</li>
          </ul>
        </div>
      </div>
      <VerifyInstall terminal="Terminal" />
    </div>

    <!-- Linux -->
    <div v-else class="node-install-section">
      <div
        class="mb-4 rounded-xl border border-orange-100 bg-gradient-to-r from-orange-50 to-amber-50 p-4 dark:border-orange-500/40 dark:from-orange-950/30 dark:to-amber-950/30 sm:mb-6 sm:p-6"
      >
        <h5
          class="mb-2 flex items-center text-base font-semibold text-gray-800 dark:text-gray-200 sm:mb-3 sm:text-lg"
        >
          <i class="fab fa-linux mr-2 text-orange-600" />
          Linux / WSL2 installation
        </h5>
        <div class="mb-4">
          <p class="mb-3 text-gray-700 dark:text-gray-300">Method 1: Using nvm (recommended)</p>
          <p class="mb-2 text-xs text-gray-600 dark:text-gray-400 sm:text-sm">
            nvm makes it easy to manage multiple Node.js versions:
          </p>
          <div
            class="overflow-x-auto rounded-lg bg-gray-900 p-3 font-mono text-xs text-green-400 dark:border dark:border-gray-700 dark:bg-gray-900 sm:p-4 sm:text-sm"
          >
            <div class="mb-2"># Install nvm</div>
            <div class="whitespace-nowrap text-gray-300">
              curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
            </div>
            <div class="mb-2 mt-3"># Reload shell configuration</div>
            <div class="whitespace-nowrap text-gray-300">source ~/.bashrc</div>
            <div class="mb-2 mt-3"># Install the latest LTS version</div>
            <div class="whitespace-nowrap text-gray-300">nvm install --lts</div>
          </div>
        </div>
        <div class="mb-4">
          <p class="mb-3 text-gray-700 dark:text-gray-300">Method 2: Using a package manager</p>
          <div
            class="overflow-x-auto rounded-lg bg-gray-900 p-3 font-mono text-xs text-green-400 dark:border dark:border-gray-700 dark:bg-gray-900 sm:p-4 sm:text-sm"
          >
            <div class="mb-2"># Ubuntu/Debian</div>
            <div class="whitespace-nowrap text-gray-300">
              curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
            </div>
            <div class="whitespace-nowrap text-gray-300">sudo apt-get install -y nodejs</div>
            <div class="mb-2 mt-3"># Fedora</div>
            <div class="whitespace-nowrap text-gray-300">sudo dnf install nodejs</div>
            <div class="mb-2 mt-3"># Arch Linux</div>
            <div class="whitespace-nowrap text-gray-300">sudo pacman -S nodejs npm</div>
          </div>
        </div>
        <div
          class="rounded-lg border border-orange-200 bg-orange-50 p-3 dark:border-orange-500/40 dark:bg-orange-950/30 sm:p-4"
        >
          <h6 class="mb-2 text-sm font-medium text-orange-800 dark:text-orange-300 sm:text-base">
            Linux / WSL2 notes
          </h6>
          <ul class="space-y-1 text-xs text-orange-700 dark:text-orange-300 sm:text-sm">
            <li>• WSL2 users should install inside the Linux subsystem, not on Windows</li>
            <li>• Using nvm avoids permission issues</li>
            <li>• Make sure your shell config file loads nvm correctly</li>
          </ul>
        </div>
      </div>
      <VerifyInstall terminal="Terminal" />
    </div>
  </div>
</template>

<script setup>
import VerifyInstall from './VerifyInstall.vue'

defineProps({
  platform: {
    type: String,
    required: true,
    validator: (value) => ['windows', 'macos', 'linux'].includes(value)
  },
  stepNumber: {
    type: [Number, String],
    default: 1
  },
  toolName: {
    type: String,
    default: 'CLI tools'
  }
})
</script>
