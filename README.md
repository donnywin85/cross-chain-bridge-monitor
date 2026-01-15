# Cross-Chain Bridge Monitor

Real-time monitoring system for cross-chain bridge transactions with multi-channel alerting capabilities.

## Features

### Multi-Chain Support
- Ethereum Mainnet
- Polygon
- Arbitrum
- Optimism
- BNB Chain
- Base

### Supported Bridges
- Stargate (LayerZero)
- Hop Protocol
- Arbitrum Native Bridge
- Optimism Native Bridge
- Polygon PoS Bridge

### Alerting Channels
- 📱 Telegram
- 💬 Discord
- 💼 Slack
- 📧 Email (coming soon)

### Alert Types
- Large transfer detection
- Stuck transaction warnings
- Bridge delays
- Low liquidity alerts
- Contract errors
- Unusual activity patterns

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Bridge Monitor                            │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │ Ethereum │  │ Polygon  │  │ Arbitrum │  │ Optimism │   │
│  │ Provider │  │ Provider │  │ Provider │  │ Provider │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘   │
│       │             │             │             │          │
│       └─────────────┴──────┬──────┴─────────────┘          │
│                            │                                │
│                    ┌───────▼───────┐                       │
│                    │ Event Handler │                       │
│                    └───────┬───────┘                       │
│                            │                                │
│            ┌───────────────┼───────────────┐               │
│            ▼               ▼               ▼               │
│     ┌──────────┐    ┌──────────┐    ┌──────────┐         │
│     │ Telegram │    │ Discord  │    │  Slack   │         │
│     └──────────┘    └──────────┘    └──────────┘         │
└─────────────────────────────────────────────────────────────┘
```

## Installation

```bash
# Clone repository
git clone https://github.com/donnywin85/cross-chain-bridge-monitor.git
cd cross-chain-bridge-monitor

# Install dependencies
npm install

# Build
npm run build

# Run
npm start
```

## Configuration

### Environment Variables

```bash
# RPC Endpoints (optional - defaults provided)
ETH_RPC_URL=https://eth.llamarpc.com
POLYGON_RPC_URL=https://polygon.llamarpc.com
ARBITRUM_RPC_URL=https://arb1.arbitrum.io/rpc
OPTIMISM_RPC_URL=https://mainnet.optimism.io

# Alert Channels
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id

DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...

SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...

# Monitoring Settings
BRIDGES=stargate-ethereum,arbitrum-inbox,optimism-portal
LARGE_TRANSFER_THRESHOLD=100000000000000000000  # 100 ETH in wei
STUCK_TIMEOUT=1800000  # 30 minutes in ms
```

### Create a `.env` file

```bash
cp .env.example .env
# Edit .env with your configuration
```

## Usage

### CLI

```bash
# Start monitoring with default config
npm start

# Development mode with hot reload
npm run dev
```

### Programmatic

```typescript
import { BridgeMonitor, AlertService } from 'cross-chain-bridge-monitor';
import { BRIDGE_CONFIGS } from 'cross-chain-bridge-monitor/bridges';

// Initialize monitor
const monitor = new BridgeMonitor();
const alertService = new AlertService();

// Setup Telegram alerts
alertService.addTelegramChannel({
  botToken: 'YOUR_BOT_TOKEN',
  chatId: 'YOUR_CHAT_ID'
});

// Connect alert service
monitor.on('alert', (alert) => {
  alertService.processAlert(alert);
});

// Register bridges to monitor
monitor.registerBridge(BRIDGE_CONFIGS['stargate-ethereum']);
monitor.registerBridge(BRIDGE_CONFIGS['arbitrum-inbox']);

// Start monitoring
await monitor.start();

// Query transactions
const pending = monitor.getPendingTransactions();
const userTxs = monitor.getTransactionsByAddress('0x...');
const stats = monitor.getStats();
```

## API Reference

### BridgeMonitor

| Method | Description |
|--------|-------------|
| `start()` | Start monitoring all registered bridges |
| `stop()` | Stop monitoring |
| `registerBridge(config)` | Add a bridge to monitor |
| `getTransaction(id)` | Get transaction by ID |
| `getPendingTransactions()` | Get all pending transactions |
| `getTransactionsByAddress(address)` | Get transactions for an address |
| `getStats()` | Get monitoring statistics |
| `setLargeTransferThreshold(wei)` | Set threshold for large transfer alerts |
| `setStuckTimeout(ms)` | Set timeout for stuck transaction detection |

### AlertService

| Method | Description |
|--------|-------------|
| `addTelegramChannel(config)` | Add Telegram notifications |
| `addDiscordChannel(config)` | Add Discord notifications |
| `addSlackChannel(config)` | Add Slack notifications |
| `processAlert(alert)` | Send alert to all channels |
| `enableChannel(name)` | Enable a notification channel |
| `disableChannel(name)` | Disable a notification channel |
| `setRateLimit(windowMs, maxAlerts)` | Configure rate limiting |

### Events

| Event | Payload | Description |
|-------|---------|-------------|
| `deposit` | `BridgeTransaction` | New bridge deposit detected |
| `completed` | `BridgeTransaction` | Transaction completed |
| `alert` | `Alert` | New alert generated |
| `started` | - | Monitor started |
| `stopped` | - | Monitor stopped |

## Adding Custom Bridges

```typescript
import { BridgeConfig } from './monitor';

const myBridge: BridgeConfig = {
  name: 'My Bridge',
  contractAddress: '0x...',
  chainId: 1,
  abi: ['event Deposit(address indexed user, uint256 amount)'],
  depositEvent: 'Deposit',
  withdrawEvent: 'Withdraw'
};

monitor.registerBridge(myBridge);
```

## Testing

```bash
# Run tests
npm test

# Run with coverage
npm run test:coverage
```

## Roadmap

- [ ] Email notifications
- [ ] Web dashboard UI
- [ ] Historical analytics
- [ ] Price impact tracking
- [ ] MEV detection
- [ ] Custom webhooks
- [ ] Database persistence
- [ ] Grafana integration

## License

MIT

## Author

**Donny Nguyen**
- GitHub: [@donnywin85](https://github.com/donnywin85)
- Email: donny.nguyen.business@gmail.com
- Discord: donnycodesdefi

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request
