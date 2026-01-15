#!/usr/bin/env node
/**
 * Cross-Chain Bridge Monitor - CLI
 * @author Donny Nguyen
 * @description Command-line interface for running the bridge monitor
 */

import { BridgeMonitor, Alert, BridgeTransaction, TransactionStatus } from './monitor';
import { AlertService } from './alerts';
import { BRIDGE_CONFIGS, getBridgesByChain } from './bridges';

// ============ Configuration ============

interface Config {
  telegram?: {
    botToken: string;
    chatId: string;
  };
  discord?: {
    webhookUrl: string;
  };
  slack?: {
    webhookUrl: string;
  };
  bridges: string[];
  largeTransferThreshold: string;
  stuckTimeout: number;
}

// ============ Main Application ============

async function main() {
  console.log('╔════════════════════════════════════════╗');
  console.log('║   Cross-Chain Bridge Monitor v1.0.0    ║');
  console.log('║         by Donny Nguyen                ║');
  console.log('╚════════════════════════════════════════╝\n');

  // Load configuration
  const config = loadConfig();

  // Initialize monitor
  const monitor = new BridgeMonitor();
  const alertService = new AlertService();

  // Setup alert channels
  setupAlertChannels(alertService, config);

  // Register bridges
  registerBridges(monitor, config.bridges);

  // Connect alert service to monitor
  monitor.on('alert', (alert: Alert) => {
    alertService.processAlert(alert);
  });

  // Log transactions
  monitor.on('deposit', (tx: BridgeTransaction) => {
    logTransaction('DEPOSIT', tx);
  });

  monitor.on('completed', (tx: BridgeTransaction) => {
    logTransaction('COMPLETED', tx);
  });

  // Configure thresholds
  if (config.largeTransferThreshold) {
    monitor.setLargeTransferThreshold(BigInt(config.largeTransferThreshold));
  }

  if (config.stuckTimeout) {
    monitor.setStuckTimeout(config.stuckTimeout);
  }

  // Start monitoring
  await monitor.start();

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n\nShutting down...');
    monitor.stop();
    printStats(monitor);
    process.exit(0);
  });

  // Print stats every 5 minutes
  setInterval(() => {
    printStats(monitor);
  }, 5 * 60 * 1000);

  console.log('\n✅ Monitor is running. Press Ctrl+C to stop.\n');
}

// ============ Configuration Loading ============

function loadConfig(): Config {
  return {
    telegram: process.env.TELEGRAM_BOT_TOKEN ? {
      botToken: process.env.TELEGRAM_BOT_TOKEN,
      chatId: process.env.TELEGRAM_CHAT_ID || ''
    } : undefined,
    
    discord: process.env.DISCORD_WEBHOOK_URL ? {
      webhookUrl: process.env.DISCORD_WEBHOOK_URL
    } : undefined,
    
    slack: process.env.SLACK_WEBHOOK_URL ? {
      webhookUrl: process.env.SLACK_WEBHOOK_URL
    } : undefined,
    
    bridges: (process.env.BRIDGES || 'stargate-ethereum,arbitrum-inbox,optimism-portal').split(','),
    
    largeTransferThreshold: process.env.LARGE_TRANSFER_THRESHOLD || '100000000000000000000', // 100 ETH
    
    stuckTimeout: parseInt(process.env.STUCK_TIMEOUT || '1800000') // 30 minutes
  };
}

// ============ Setup Functions ============

function setupAlertChannels(alertService: AlertService, config: Config): void {
  if (config.telegram) {
    alertService.addTelegramChannel(config.telegram);
  }

  if (config.discord) {
    alertService.addDiscordChannel(config.discord);
  }

  if (config.slack) {
    alertService.addSlackChannel(config.slack);
  }

  if (!config.telegram && !config.discord && !config.slack) {
    console.log('⚠️  No alert channels configured. Alerts will only be logged to console.');
  }
}

function registerBridges(monitor: BridgeMonitor, bridgeKeys: string[]): void {
  console.log('Registering bridges...');
  
  for (const key of bridgeKeys) {
    const config = BRIDGE_CONFIGS[key.trim()];
    if (config) {
      monitor.registerBridge(config);
    } else {
      console.warn(`⚠️  Unknown bridge: ${key}`);
    }
  }
}

// ============ Logging Functions ============

function logTransaction(type: string, tx: BridgeTransaction): void {
  const amount = formatEther(tx.amount);
  const status = getStatusEmoji(tx.status);
  
  console.log(`${status} [${type}] ${tx.bridge}`);
  console.log(`   Amount: ${amount} ETH`);
  console.log(`   Chain: ${tx.sourceChain} → ${tx.destChain}`);
  console.log(`   Hash: ${tx.sourceTxHash.slice(0, 20)}...`);
  console.log('');
}

function printStats(monitor: BridgeMonitor): void {
  const stats = monitor.getStats();
  
  console.log('\n📊 Monitor Statistics:');
  console.log('─'.repeat(40));
  console.log(`   Total Transactions: ${stats.totalTransactions}`);
  console.log(`   Pending: ${stats.pendingTransactions}`);
  console.log(`   Completed: ${stats.completedTransactions}`);
  console.log(`   Stuck: ${stats.stuckTransactions}`);
  console.log(`   Total Volume: ${formatEther(stats.totalVolume)} ETH`);
  console.log(`   Alerts: ${stats.alertCount}`);
  console.log(`   Connected Chains: ${stats.connectedChains}`);
  console.log(`   Registered Bridges: ${stats.registeredBridges}`);
  console.log('─'.repeat(40) + '\n');
}

// ============ Helper Functions ============

function formatEther(wei: bigint): string {
  const eth = Number(wei) / 1e18;
  return eth.toFixed(4);
}

function getStatusEmoji(status: TransactionStatus): string {
  switch (status) {
    case TransactionStatus.PENDING: return '⏳';
    case TransactionStatus.CONFIRMING: return '🔄';
    case TransactionStatus.COMPLETED: return '✅';
    case TransactionStatus.FAILED: return '❌';
    case TransactionStatus.STUCK: return '🚨';
    default: return '❓';
  }
}

// ============ Run Application ============

main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});

export { main };
