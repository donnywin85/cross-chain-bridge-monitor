/**
 * Cross-Chain Bridge Monitor
 * @author Donny Nguyen
 * @description Real-time monitoring system for cross-chain bridge transactions
 * Supports multiple bridges and chains with alerting capabilities
 */

import { ethers } from 'ethers';
import { EventEmitter } from 'events';

// ============ Types ============

export interface ChainConfig {
  chainId: number;
  name: string;
  rpcUrl: string;
  explorerUrl: string;
  nativeCurrency: string;
}

export interface BridgeConfig {
  name: string;
  contractAddress: string;
  chainId: number;
  abi: ethers.InterfaceAbi;
  depositEvent: string;
  withdrawEvent: string;
}

export interface BridgeTransaction {
  id: string;
  bridge: string;
  sourceChain: number;
  destChain: number;
  sender: string;
  recipient: string;
  token: string;
  amount: bigint;
  status: TransactionStatus;
  sourceTxHash: string;
  destTxHash?: string;
  timestamp: number;
  estimatedArrival?: number;
}

export enum TransactionStatus {
  PENDING = 'PENDING',
  CONFIRMING = 'CONFIRMING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  STUCK = 'STUCK'
}

export interface Alert {
  id: string;
  type: AlertType;
  severity: AlertSeverity;
  message: string;
  transaction?: BridgeTransaction;
  timestamp: number;
}

export enum AlertType {
  LARGE_TRANSFER = 'LARGE_TRANSFER',
  STUCK_TRANSACTION = 'STUCK_TRANSACTION',
  BRIDGE_DELAY = 'BRIDGE_DELAY',
  LOW_LIQUIDITY = 'LOW_LIQUIDITY',
  CONTRACT_ERROR = 'CONTRACT_ERROR',
  UNUSUAL_ACTIVITY = 'UNUSUAL_ACTIVITY'
}

export enum AlertSeverity {
  INFO = 'INFO',
  WARNING = 'WARNING',
  CRITICAL = 'CRITICAL'
}

// ============ Chain Configurations ============

export const SUPPORTED_CHAINS: Record<number, ChainConfig> = {
  1: {
    chainId: 1,
    name: 'Ethereum',
    rpcUrl: process.env.ETH_RPC_URL || 'https://eth.llamarpc.com',
    explorerUrl: 'https://etherscan.io',
    nativeCurrency: 'ETH'
  },
  137: {
    chainId: 137,
    name: 'Polygon',
    rpcUrl: process.env.POLYGON_RPC_URL || 'https://polygon.llamarpc.com',
    explorerUrl: 'https://polygonscan.com',
    nativeCurrency: 'MATIC'
  },
  42161: {
    chainId: 42161,
    name: 'Arbitrum',
    rpcUrl: process.env.ARBITRUM_RPC_URL || 'https://arb1.arbitrum.io/rpc',
    explorerUrl: 'https://arbiscan.io',
    nativeCurrency: 'ETH'
  },
  10: {
    chainId: 10,
    name: 'Optimism',
    rpcUrl: process.env.OPTIMISM_RPC_URL || 'https://mainnet.optimism.io',
    explorerUrl: 'https://optimistic.etherscan.io',
    nativeCurrency: 'ETH'
  },
  56: {
    chainId: 56,
    name: 'BNB Chain',
    rpcUrl: process.env.BSC_RPC_URL || 'https://bsc-dataseed.binance.org',
    explorerUrl: 'https://bscscan.com',
    nativeCurrency: 'BNB'
  },
  8453: {
    chainId: 8453,
    name: 'Base',
    rpcUrl: process.env.BASE_RPC_URL || 'https://mainnet.base.org',
    explorerUrl: 'https://basescan.org',
    nativeCurrency: 'ETH'
  }
};

// ============ Bridge Monitor Class ============

export class BridgeMonitor extends EventEmitter {
  private providers: Map<number, ethers.Provider> = new Map();
  private bridges: Map<string, BridgeConfig> = new Map();
  private transactions: Map<string, BridgeTransaction> = new Map();
  private alerts: Alert[] = [];
  private isRunning: boolean = false;
  
  // Thresholds
  private largeTransferThreshold: bigint = ethers.parseEther('100'); // 100 ETH equivalent
  private stuckTransactionTimeout: number = 30 * 60 * 1000; // 30 minutes

  constructor() {
    super();
    this.initializeProviders();
  }

  // ============ Initialization ============

  private initializeProviders(): void {
    for (const [chainId, config] of Object.entries(SUPPORTED_CHAINS)) {
      try {
        const provider = new ethers.JsonRpcProvider(config.rpcUrl);
        this.providers.set(Number(chainId), provider);
        console.log(`✓ Connected to ${config.name}`);
      } catch (error) {
        console.error(`✗ Failed to connect to ${config.name}:`, error);
      }
    }
  }

  // ============ Bridge Registration ============

  public registerBridge(config: BridgeConfig): void {
    this.bridges.set(config.name, config);
    console.log(`✓ Registered bridge: ${config.name}`);
  }

  // ============ Monitoring ============

  public async start(): Promise<void> {
    if (this.isRunning) {
      console.log('Monitor is already running');
      return;
    }

    this.isRunning = true;
    console.log('🚀 Starting Bridge Monitor...');

    // Subscribe to bridge events
    for (const [name, bridge] of this.bridges) {
      await this.subscribeToBridge(bridge);
    }

    // Start periodic checks
    this.startPeriodicChecks();

    this.emit('started');
  }

  public stop(): void {
    this.isRunning = false;
    console.log('🛑 Stopping Bridge Monitor...');
    this.emit('stopped');
  }

  private async subscribeToBridge(bridge: BridgeConfig): Promise<void> {
    const provider = this.providers.get(bridge.chainId);
    if (!provider) {
      console.error(`No provider for chain ${bridge.chainId}`);
      return;
    }

    const contract = new ethers.Contract(
      bridge.contractAddress,
      bridge.abi,
      provider
    );

    // Listen for deposit events
    contract.on(bridge.depositEvent, (...args) => {
      this.handleDepositEvent(bridge, args);
    });

    // Listen for withdrawal events
    contract.on(bridge.withdrawEvent, (...args) => {
      this.handleWithdrawEvent(bridge, args);
    });

    console.log(`📡 Subscribed to ${bridge.name} events`);
  }

  // ============ Event Handlers ============

  private handleDepositEvent(bridge: BridgeConfig, args: any[]): void {
    const event = args[args.length - 1]; // Last arg is event object
    
    const tx: BridgeTransaction = {
      id: `${bridge.name}-${event.transactionHash}-${event.logIndex}`,
      bridge: bridge.name,
      sourceChain: bridge.chainId,
      destChain: this.parseDestChain(args),
      sender: args[0],
      recipient: args[1] || args[0],
      token: args[2] || ethers.ZeroAddress,
      amount: BigInt(args[3] || 0),
      status: TransactionStatus.PENDING,
      sourceTxHash: event.transactionHash,
      timestamp: Date.now(),
      estimatedArrival: Date.now() + this.getEstimatedTime(bridge.name)
    };

    this.transactions.set(tx.id, tx);
    this.emit('deposit', tx);
    
    console.log(`📥 Deposit detected: ${this.formatAmount(tx.amount)} on ${bridge.name}`);

    // Check for large transfers
    if (tx.amount >= this.largeTransferThreshold) {
      this.createAlert({
        type: AlertType.LARGE_TRANSFER,
        severity: AlertSeverity.WARNING,
        message: `Large transfer detected: ${this.formatAmount(tx.amount)}`,
        transaction: tx
      });
    }
  }

  private handleWithdrawEvent(bridge: BridgeConfig, args: any[]): void {
    const event = args[args.length - 1];
    
    // Try to match with pending transaction
    const matchingTx = this.findMatchingTransaction(args);
    
    if (matchingTx) {
      matchingTx.status = TransactionStatus.COMPLETED;
      matchingTx.destTxHash = event.transactionHash;
      this.emit('completed', matchingTx);
      console.log(`✅ Transaction completed: ${matchingTx.id}`);
    }
  }

  // ============ Periodic Checks ============

  private startPeriodicChecks(): void {
    // Check for stuck transactions every minute
    setInterval(() => {
      if (!this.isRunning) return;
      this.checkStuckTransactions();
    }, 60 * 1000);

    // Health check every 5 minutes
    setInterval(() => {
      if (!this.isRunning) return;
      this.performHealthCheck();
    }, 5 * 60 * 1000);
  }

  private checkStuckTransactions(): void {
    const now = Date.now();
    
    for (const [id, tx] of this.transactions) {
      if (tx.status === TransactionStatus.PENDING) {
        const elapsed = now - tx.timestamp;
        
        if (elapsed > this.stuckTransactionTimeout) {
          tx.status = TransactionStatus.STUCK;
          
          this.createAlert({
            type: AlertType.STUCK_TRANSACTION,
            severity: AlertSeverity.CRITICAL,
            message: `Transaction stuck for ${Math.round(elapsed / 60000)} minutes`,
            transaction: tx
          });
        }
      }
    }
  }

  private async performHealthCheck(): Promise<void> {
    for (const [chainId, provider] of this.providers) {
      try {
        const blockNumber = await provider.getBlockNumber();
        console.log(`💚 ${SUPPORTED_CHAINS[chainId].name}: Block ${blockNumber}`);
      } catch (error) {
        this.createAlert({
          type: AlertType.CONTRACT_ERROR,
          severity: AlertSeverity.WARNING,
          message: `Connection issue with ${SUPPORTED_CHAINS[chainId].name}`
        });
      }
    }
  }

  // ============ Alert Management ============

  private createAlert(params: Omit<Alert, 'id' | 'timestamp'>): void {
    const alert: Alert = {
      id: `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      ...params
    };

    this.alerts.push(alert);
    this.emit('alert', alert);

    const emoji = params.severity === AlertSeverity.CRITICAL ? '🚨' :
                  params.severity === AlertSeverity.WARNING ? '⚠️' : 'ℹ️';
    
    console.log(`${emoji} [${params.severity}] ${params.message}`);
  }

  // ============ Query Methods ============

  public getTransaction(id: string): BridgeTransaction | undefined {
    return this.transactions.get(id);
  }

  public getPendingTransactions(): BridgeTransaction[] {
    return Array.from(this.transactions.values())
      .filter(tx => tx.status === TransactionStatus.PENDING);
  }

  public getTransactionsByAddress(address: string): BridgeTransaction[] {
    const normalized = address.toLowerCase();
    return Array.from(this.transactions.values())
      .filter(tx => 
        tx.sender.toLowerCase() === normalized ||
        tx.recipient.toLowerCase() === normalized
      );
  }

  public getRecentAlerts(count: number = 10): Alert[] {
    return this.alerts.slice(-count);
  }

  public getStats(): MonitorStats {
    const txs = Array.from(this.transactions.values());
    return {
      totalTransactions: txs.length,
      pendingTransactions: txs.filter(tx => tx.status === TransactionStatus.PENDING).length,
      completedTransactions: txs.filter(tx => tx.status === TransactionStatus.COMPLETED).length,
      stuckTransactions: txs.filter(tx => tx.status === TransactionStatus.STUCK).length,
      totalVolume: txs.reduce((sum, tx) => sum + tx.amount, 0n),
      alertCount: this.alerts.length,
      connectedChains: this.providers.size,
      registeredBridges: this.bridges.size
    };
  }

  // ============ Helper Methods ============

  private parseDestChain(args: any[]): number {
    // Implementation depends on bridge ABI
    return args[4] || 1;
  }

  private findMatchingTransaction(args: any[]): BridgeTransaction | undefined {
    // Match by sender/recipient and amount
    for (const tx of this.transactions.values()) {
      if (tx.status === TransactionStatus.PENDING &&
          tx.recipient.toLowerCase() === args[1]?.toLowerCase() &&
          tx.amount === BigInt(args[3] || 0)) {
        return tx;
      }
    }
    return undefined;
  }

  private getEstimatedTime(bridgeName: string): number {
    // Estimated confirmation times by bridge (in ms)
    const estimates: Record<string, number> = {
      'Arbitrum Bridge': 10 * 60 * 1000,      // 10 minutes
      'Optimism Bridge': 20 * 60 * 1000,      // 20 minutes
      'Polygon Bridge': 30 * 60 * 1000,       // 30 minutes
      'Stargate': 5 * 60 * 1000,              // 5 minutes
      'Hop Protocol': 15 * 60 * 1000,         // 15 minutes
      'default': 15 * 60 * 1000
    };
    return estimates[bridgeName] || estimates['default'];
  }

  private formatAmount(amount: bigint): string {
    return `${ethers.formatEther(amount)} ETH`;
  }

  // ============ Configuration ============

  public setLargeTransferThreshold(threshold: bigint): void {
    this.largeTransferThreshold = threshold;
  }

  public setStuckTimeout(timeout: number): void {
    this.stuckTransactionTimeout = timeout;
  }
}

// ============ Stats Interface ============

export interface MonitorStats {
  totalTransactions: number;
  pendingTransactions: number;
  completedTransactions: number;
  stuckTransactions: number;
  totalVolume: bigint;
  alertCount: number;
  connectedChains: number;
  registeredBridges: number;
}

// ============ Export ============

export default BridgeMonitor;
