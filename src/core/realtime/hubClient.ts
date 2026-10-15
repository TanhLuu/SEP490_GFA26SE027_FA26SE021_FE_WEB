import {
  HttpTransportType,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
  type HubConnection,
} from '@microsoft/signalr';
import { appConfig } from '@/app/config/env';
import { currentAccessToken, gatewayUrl } from '@/core/api';

/** Gateway WebSocket hub paths (gateway/ocelot.json "/<family>/hubs/{everything}" routes). */
export const HUBS = {
  b2bMessages: '/b2b-networking/hubs/b2b-messages',
  notifications: '/notification/hubs/notifications',
} as const;
export type HubPath = (typeof HUBS)[keyof typeof HUBS];

type Listener = (connected: boolean) => void;

/**
 * One shared connection per hub, opened on first use. The Gateway proxies hubs as WebSockets only,
 * so negotiation is skipped. Hub events carry metadata only; callers re-read data over REST.
 */
class SharedHub {
  private connection: HubConnection | null = null;
  private starting: Promise<boolean> | null = null;
  private readonly listeners = new Set<Listener>();
  private readonly resubscribers = new Set<() => void>();

  constructor(private readonly path: HubPath) {}

  get connected(): boolean {
    return this.connection?.state === HubConnectionState.Connected;
  }

  private build(): HubConnection {
    const connection = new HubConnectionBuilder()
      .withUrl(gatewayUrl(this.path), {
        skipNegotiation: true,
        transport: HttpTransportType.WebSockets,
        accessTokenFactory: async () => (await currentAccessToken()) ?? '',
      })
      .withAutomaticReconnect([0, 2_000, 5_000, 10_000, 30_000])
      .configureLogging(LogLevel.None)
      .build();
    connection.onreconnecting(() => this.emit(false));
    connection.onreconnected(() => {
      this.emit(true);
      // Group membership is per connection: re-join after the server issues a new connection id.
      this.resubscribers.forEach((subscribe) => subscribe());
    });
    connection.onclose(() => {
      this.emit(false);
      this.connection = null;
    });
    return connection;
  }

  private emit(connected: boolean) {
    this.listeners.forEach((listener) => listener(connected));
  }

  /** Starts the connection once; resolves false when realtime is unavailable (callers keep polling). */
  async start(): Promise<boolean> {
    if (!appConfig.realtimeEnabled) return false;
    if (this.connected) return true;
    if (this.starting) return this.starting;
    if (!(await currentAccessToken())) return false;
    this.connection ??= this.build();
    const connection = this.connection;
    this.starting = connection
      .start()
      .then(() => {
        this.emit(true);
        return true;
      })
      .catch(() => {
        this.connection = null;
        return false;
      })
      .finally(() => {
        this.starting = null;
      });
    return this.starting;
  }

  on(event: string, handler: (payload: unknown) => void): () => void {
    const connection = this.connection;
    if (!connection) return () => {};
    connection.on(event, handler);
    return () => connection.off(event, handler);
  }

  async invoke(method: string, ...args: unknown[]): Promise<void> {
    if (!this.connected || !this.connection) return;
    await this.connection.invoke(method, ...args);
  }

  watch(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  addResubscriber(subscribe: () => void): () => void {
    this.resubscribers.add(subscribe);
    return () => this.resubscribers.delete(subscribe);
  }

  async stop(): Promise<void> {
    const connection = this.connection;
    this.connection = null;
    if (connection) await connection.stop().catch(() => undefined);
  }
}

const hubs = new Map<HubPath, SharedHub>();

export function sharedHub(path: HubPath): SharedHub {
  let hub = hubs.get(path);
  if (!hub) {
    hub = new SharedHub(path);
    hubs.set(path, hub);
  }
  return hub;
}

/** Closes every hub (sign-out). */
export async function stopAllHubs(): Promise<void> {
  await Promise.all([...hubs.values()].map((hub) => hub.stop()));
}
