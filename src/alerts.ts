/**
 * Alert Service
 * @author Donny Nguyen
 * @description Multi-channel alerting system for bridge monitoring
 * Supports Telegram, Discord, Slack, and Email notifications
 */

import { Alert, AlertSeverity, AlertType, BridgeTransaction } from './monitor';

// ============ Types ============

export interface AlertChannel {
  name: string;
  enabled: boolean;
  send(alert: FormattedAlert): Promise<boolean>;
}

export interface FormattedAlert {
  title: string;
  message: string;
  severity: AlertSeverity;
  fields: AlertField[];
  timestamp: number;
  color: string;
}

export interface AlertField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface TelegramConfig {
  botToken: string;
  chatId: string;
}

export interface DiscordConfig {
  webhookUrl: string;
}

export interface SlackConfig {
  webhookUrl: string;
  channel?: string;
}

export interface EmailConfig {
  smtpHost: string;
  smtpPort: number;
  username: string;
  password: string;
  from: string;
  to: string[];
}

// ============ Alert Service ============

export class AlertService {
  private channels: Map<string, AlertChannel> = new Map();
  private alertHistory: Alert[] = [];
  private rateLimiter: Map<string, number> = new Map();
  private rateLimitWindow: number = 60000; // 1 minute
  private maxAlertsPerWindow: number = 10;

  constructor() {}

  // ============ Channel Registration ============

  public addTelegramChannel(config: TelegramConfig): void {
    const channel: AlertChannel = {
      name: 'telegram',
      enabled: true,
      send: async (alert: FormattedAlert) => {
        return this.sendTelegram(config, alert);
      }
    };
    this.channels.set('telegram', channel);
    console.log('✓ Telegram alerts enabled');
  }

  public addDiscordChannel(config: DiscordConfig): void {
    const channel: AlertChannel = {
      name: 'discord',
      enabled: true,
      send: async (alert: FormattedAlert) => {
        return this.sendDiscord(config, alert);
      }
    };
    this.channels.set('discord', channel);
    console.log('✓ Discord alerts enabled');
  }

  public addSlackChannel(config: SlackConfig): void {
    const channel: AlertChannel = {
      name: 'slack',
      enabled: true,
      send: async (alert: FormattedAlert) => {
        return this.sendSlack(config, alert);
      }
    };
    this.channels.set('slack', channel);
    console.log('✓ Slack alerts enabled');
  }

  // ============ Alert Processing ============

  public async processAlert(alert: Alert): Promise<void> {
    // Rate limiting check
    if (!this.checkRateLimit(alert.type)) {
      console.log(`Rate limit exceeded for ${alert.type}, skipping alert`);
      return;
    }

    // Store in history
    this.alertHistory.push(alert);

    // Format alert for channels
    const formattedAlert = this.formatAlert(alert);

    // Send to all enabled channels
    const sendPromises: Promise<boolean>[] = [];
    
    for (const [name, channel] of this.channels) {
      if (channel.enabled && this.shouldSendToChannel(alert, name)) {
        sendPromises.push(
          channel.send(formattedAlert).catch(err => {
            console.error(`Failed to send to ${name}:`, err);
            return false;
          })
        );
      }
    }

    const results = await Promise.all(sendPromises);
    const successCount = results.filter(r => r).length;
    console.log(`Alert sent to ${successCount}/${sendPromises.length} channels`);
  }

  // ============ Formatting ============

  private formatAlert(alert: Alert): FormattedAlert {
    const color = this.getSeverityColor(alert.severity);
    const emoji = this.getSeverityEmoji(alert.severity);
    
    const fields: AlertField[] = [
      { name: 'Type', value: alert.type, inline: true },
      { name: 'Severity', value: alert.severity, inline: true },
      { name: 'Time', value: new Date(alert.timestamp).toISOString(), inline: true }
    ];

    // Add transaction details if present
    if (alert.transaction) {
      const tx = alert.transaction;
      fields.push(
        { name: 'Bridge', value: tx.bridge, inline: true },
        { name: 'Amount', value: this.formatAmount(tx.amount), inline: true },
        { name: 'Status', value: tx.status, inline: true },
        { name: 'Source Chain', value: String(tx.sourceChain), inline: true },
        { name: 'Dest Chain', value: String(tx.destChain), inline: true },
        { name: 'Tx Hash', value: this.shortenHash(tx.sourceTxHash), inline: false }
      );
    }

    return {
      title: `${emoji} Bridge Monitor Alert`,
      message: alert.message,
      severity: alert.severity,
      fields,
      timestamp: alert.timestamp,
      color
    };
  }

  // ============ Channel Implementations ============

  private async sendTelegram(config: TelegramConfig, alert: FormattedAlert): Promise<boolean> {
    const text = this.formatTelegramMessage(alert);
    
    const url = `https://api.telegram.org/bot${config.botToken}/sendMessage`;
    
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: config.chatId,
          text,
          parse_mode: 'HTML'
        })
      });

      return response.ok;
    } catch (error) {
      console.error('Telegram send error:', error);
      return false;
    }
  }

  private async sendDiscord(config: DiscordConfig, alert: FormattedAlert): Promise<boolean> {
    const embed = {
      title: alert.title,
      description: alert.message,
      color: parseInt(alert.color.replace('#', ''), 16),
      fields: alert.fields.map(f => ({
        name: f.name,
        value: f.value,
        inline: f.inline ?? false
      })),
      timestamp: new Date(alert.timestamp).toISOString()
    };

    try {
      const response = await fetch(config.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ embeds: [embed] })
      });

      return response.ok;
    } catch (error) {
      console.error('Discord send error:', error);
      return false;
    }
  }

  private async sendSlack(config: SlackConfig, alert: FormattedAlert): Promise<boolean> {
    const blocks = [
      {
        type: 'header',
        text: { type: 'plain_text', text: alert.title }
      },
      {
        type: 'section',
        text: { type: 'mrkdwn', text: alert.message }
      },
      {
        type: 'section',
        fields: alert.fields.map(f => ({
          type: 'mrkdwn',
          text: `*${f.name}:* ${f.value}`
        }))
      }
    ];

    try {
      const response = await fetch(config.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: config.channel,
          blocks,
          attachments: [{
            color: alert.color
          }]
        })
      });

      return response.ok;
    } catch (error) {
      console.error('Slack send error:', error);
      return false;
    }
  }

  // ============ Helper Methods ============

  private formatTelegramMessage(alert: FormattedAlert): string {
    let message = `<b>${alert.title}</b>\n\n`;
    message += `${alert.message}\n\n`;
    
    for (const field of alert.fields) {
      message += `<b>${field.name}:</b> ${field.value}\n`;
    }
    
    return message;
  }

  private checkRateLimit(alertType: string): boolean {
    const now = Date.now();
    const key = alertType;
    const lastTime = this.rateLimiter.get(key) || 0;
    
    if (now - lastTime < this.rateLimitWindow) {
      const count = this.getAlertCountInWindow(alertType);
      if (count >= this.maxAlertsPerWindow) {
        return false;
      }
    }
    
    this.rateLimiter.set(key, now);
    return true;
  }

  private getAlertCountInWindow(alertType: string): number {
    const windowStart = Date.now() - this.rateLimitWindow;
    return this.alertHistory.filter(
      a => a.type === alertType && a.timestamp > windowStart
    ).length;
  }

  private shouldSendToChannel(alert: Alert, channelName: string): boolean {
    // Send critical alerts to all channels
    if (alert.severity === AlertSeverity.CRITICAL) return true;
    
    // Info alerts only to Telegram/Discord
    if (alert.severity === AlertSeverity.INFO) {
      return channelName !== 'slack';
    }
    
    return true;
  }

  private getSeverityColor(severity: AlertSeverity): string {
    switch (severity) {
      case AlertSeverity.CRITICAL: return '#FF0000';
      case AlertSeverity.WARNING: return '#FFA500';
      case AlertSeverity.INFO: return '#00FF00';
      default: return '#808080';
    }
  }

  private getSeverityEmoji(severity: AlertSeverity): string {
    switch (severity) {
      case AlertSeverity.CRITICAL: return '🚨';
      case AlertSeverity.WARNING: return '⚠️';
      case AlertSeverity.INFO: return 'ℹ️';
      default: return '📋';
    }
  }

  private formatAmount(amount: bigint): string {
    const eth = Number(amount) / 1e18;
    return `${eth.toFixed(4)} ETH`;
  }

  private shortenHash(hash: string): string {
    if (!hash) return 'N/A';
    return `${hash.slice(0, 10)}...${hash.slice(-8)}`;
  }

  // ============ Configuration ============

  public enableChannel(name: string): void {
    const channel = this.channels.get(name);
    if (channel) channel.enabled = true;
  }

  public disableChannel(name: string): void {
    const channel = this.channels.get(name);
    if (channel) channel.enabled = false;
  }

  public setRateLimit(windowMs: number, maxAlerts: number): void {
    this.rateLimitWindow = windowMs;
    this.maxAlertsPerWindow = maxAlerts;
  }

  public getAlertHistory(): Alert[] {
    return [...this.alertHistory];
  }

  public clearHistory(): void {
    this.alertHistory = [];
  }
}

export default AlertService;
