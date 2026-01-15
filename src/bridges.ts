/**
 * Bridge Configurations
 * @author Donny Nguyen
 * @description Pre-configured settings for popular cross-chain bridges
 */

import { BridgeConfig } from './monitor';

// ============ Generic Bridge ABI ============

const GENERIC_BRIDGE_ABI = [
  'event Deposit(address indexed sender, address indexed recipient, address token, uint256 amount, uint256 destChainId)',
  'event Withdrawal(address indexed recipient, address token, uint256 amount, bytes32 indexed depositHash)',
  'function deposit(address token, uint256 amount, uint256 destChainId, address recipient) payable',
  'function withdraw(address token, uint256 amount, address recipient, bytes proof)'
];

// ============ Stargate ABI ============

const STARGATE_ABI = [
  'event Swap(uint16 chainId, uint256 dstPoolId, address from, uint256 amountSD, uint256 eqReward, uint256 eqFee, uint256 protocolFee, uint256 lpFee)',
  'event SendToChain(uint16 indexed dstChainId, bytes indexed dstAddress, uint256 qty)',
  'event ReceiveFromChain(uint16 indexed srcChainId, bytes indexed srcAddress, uint256 qty)',
  'function swap(uint16 _dstChainId, uint256 _srcPoolId, uint256 _dstPoolId, address payable _refundAddress, uint256 _amountLD, uint256 _minAmountLD, tuple(uint256 dstGasForCall, uint256 dstNativeAmount, bytes dstNativeAddr) _lzTxParams, bytes _to, bytes _payload) payable'
];

// ============ Hop Protocol ABI ============

const HOP_ABI = [
  'event TransferSent(bytes32 indexed transferId, uint256 indexed chainId, address indexed recipient, uint256 amount, uint256 transferNonce, uint256 bonderFee, uint256 index, uint256 amountOutMin, uint256 deadline)',
  'event TransferFromL1Completed(address indexed recipient, uint256 amount, uint256 amountOutMin, uint256 deadline, address indexed relayer, uint256 relayerFee)',
  'function sendToL2(uint256 chainId, address recipient, uint256 amount, uint256 amountOutMin, uint256 deadline, address relayer, uint256 relayerFee) payable'
];

// ============ Arbitrum Bridge ABI ============

const ARBITRUM_BRIDGE_ABI = [
  'event MessageDelivered(uint256 indexed messageIndex, bytes32 indexed beforeInboxAcc, address inbox, uint8 kind, address sender, bytes32 messageDataHash, uint256 baseFeeL1, uint64 timestamp)',
  'event InboxMessageDelivered(uint256 indexed messageNum, bytes data)',
  'event OutBoxTransactionExecuted(address indexed to, address indexed l2Sender, uint256 indexed zero, uint256 transactionIndex)',
  'function depositEth() payable returns (uint256)',
  'function outboundTransfer(address _l1Token, address _to, uint256 _amount, uint256 _maxGas, uint256 _gasPriceBid, bytes _data) payable returns (bytes)'
];

// ============ Optimism Bridge ABI ============

const OPTIMISM_BRIDGE_ABI = [
  'event ETHDepositInitiated(address indexed _from, address indexed _to, uint256 _amount, bytes _data)',
  'event ETHWithdrawalFinalized(address indexed _from, address indexed _to, uint256 _amount, bytes _data)',
  'event ERC20DepositInitiated(address indexed _l1Token, address indexed _l2Token, address indexed _from, address _to, uint256 _amount, bytes _data)',
  'function depositETH(uint32 _minGasLimit, bytes _extraData) payable',
  'function depositERC20(address _l1Token, address _l2Token, uint256 _amount, uint32 _minGasLimit, bytes _extraData)'
];

// ============ Polygon Bridge ABI ============

const POLYGON_BRIDGE_ABI = [
  'event LockedEther(address indexed depositor, address indexed depositReceiver, uint256 amount)',
  'event LockedERC20(address indexed depositor, address indexed depositReceiver, address indexed rootToken, uint256 amount)',
  'event ExitedEther(address indexed exitor, uint256 amount)',
  'function depositEtherFor(address user) payable',
  'function depositFor(address user, address rootToken, bytes depositData)'
];

// ============ Bridge Configurations ============

export const BRIDGE_CONFIGS: Record<string, BridgeConfig> = {
  // Stargate (LayerZero)
  'stargate-ethereum': {
    name: 'Stargate',
    contractAddress: '0x8731d54E9D02c286767d56ac03e8037C07e01e98',
    chainId: 1,
    abi: STARGATE_ABI,
    depositEvent: 'SendToChain',
    withdrawEvent: 'ReceiveFromChain'
  },
  'stargate-polygon': {
    name: 'Stargate',
    contractAddress: '0x45A01E4e04F14f7A4a6702c74187c5F6222033cd',
    chainId: 137,
    abi: STARGATE_ABI,
    depositEvent: 'SendToChain',
    withdrawEvent: 'ReceiveFromChain'
  },
  'stargate-arbitrum': {
    name: 'Stargate',
    contractAddress: '0x53Bf833A5d6c4ddA888F69c22C88C9f356a41614',
    chainId: 42161,
    abi: STARGATE_ABI,
    depositEvent: 'SendToChain',
    withdrawEvent: 'ReceiveFromChain'
  },

  // Hop Protocol
  'hop-ethereum': {
    name: 'Hop Protocol',
    contractAddress: '0xb8901acB165ed027E32754E0FFe830802919727f',
    chainId: 1,
    abi: HOP_ABI,
    depositEvent: 'TransferSent',
    withdrawEvent: 'TransferFromL1Completed'
  },

  // Arbitrum Native Bridge
  'arbitrum-inbox': {
    name: 'Arbitrum Bridge',
    contractAddress: '0x4Dbd4fc535Ac27206064B68FfCf827b0A60BAB3f',
    chainId: 1,
    abi: ARBITRUM_BRIDGE_ABI,
    depositEvent: 'InboxMessageDelivered',
    withdrawEvent: 'OutBoxTransactionExecuted'
  },

  // Optimism Native Bridge
  'optimism-portal': {
    name: 'Optimism Bridge',
    contractAddress: '0x99C9fc46f92E8a1c0deC1b1747d010903E884bE1',
    chainId: 1,
    abi: OPTIMISM_BRIDGE_ABI,
    depositEvent: 'ETHDepositInitiated',
    withdrawEvent: 'ETHWithdrawalFinalized'
  },

  // Polygon Bridge (PoS)
  'polygon-rootchain': {
    name: 'Polygon Bridge',
    contractAddress: '0xA0c68C638235ee32657e8f720a23ceC1bFc77C77',
    chainId: 1,
    abi: POLYGON_BRIDGE_ABI,
    depositEvent: 'LockedEther',
    withdrawEvent: 'ExitedEther'
  }
};

// ============ Helper Functions ============

export function getBridgeConfig(bridgeKey: string): BridgeConfig | undefined {
  return BRIDGE_CONFIGS[bridgeKey];
}

export function getBridgesByChain(chainId: number): BridgeConfig[] {
  return Object.values(BRIDGE_CONFIGS).filter(config => config.chainId === chainId);
}

export function getAllBridgeNames(): string[] {
  return [...new Set(Object.values(BRIDGE_CONFIGS).map(config => config.name))];
}

// ============ Token Addresses ============

export const COMMON_TOKENS: Record<string, Record<number, string>> = {
  USDC: {
    1: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    137: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
    42161: '0xFF970A61A04b1cA14834A43f5dE4533eBDDB5CC8',
    10: '0x7F5c764cBc14f9669B88837ca1490cCa17c31607',
    8453: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
  },
  USDT: {
    1: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    137: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
    42161: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9',
    10: '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58'
  },
  WETH: {
    1: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
    137: '0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619',
    42161: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1',
    10: '0x4200000000000000000000000000000000000006',
    8453: '0x4200000000000000000000000000000000000006'
  }
};

export default BRIDGE_CONFIGS;
