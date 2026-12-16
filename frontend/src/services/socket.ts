type MessageHandler = (data: any) => void;

class SocketService {
  private ws: WebSocket | null = null;
  private listeners = new Map<string, Set<MessageHandler>>();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectTimeout: number | null = null;
  private targetUrl: string | null = null;
  private shouldReconnect = false;

  connect(roomId: string): void {
    const url = new URL('/api/events', window.location.origin);

    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.searchParams.set('roomId', roomId);

    if (
      this.targetUrl === url.toString() &&
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.disconnect();
    this.targetUrl = url.toString();
    this.shouldReconnect = true;
    this.reconnectAttempts = 0;
    this.openSocket();
  }

  private openSocket(): void {
    if (!this.targetUrl || !this.shouldReconnect) return;

    try {
      this.ws = new WebSocket(this.targetUrl);

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.emitInternal('open', null);
      };

      this.ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);

          if (payload.type) {
            this.emitInternal(
              payload.type,
              payload.room ?? payload.data ?? payload
            );
          }
        } catch (error) {
          console.error('[WS] Failed to parse incoming packet:', error);
        }
      };

      this.ws.onclose = () => {
        this.ws = null;
        this.emitInternal('close', null);
        this.attemptReconnect();
      };

      this.ws.onerror = (error) => {
        console.error('[WS] Socket error:', error);
      };
    } catch (error) {
      console.error('[WS] Connection failed:', error);
      this.attemptReconnect();
    }
  }

  private attemptReconnect(): void {
    if (
      !this.shouldReconnect ||
      !this.targetUrl ||
      this.reconnectAttempts >= this.maxReconnectAttempts
    ) {
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(
      1000 * Math.pow(2, this.reconnectAttempts),
      10000
    );

    this.reconnectTimeout = window.setTimeout(() => {
      this.openSocket();
    }, delay);
  }

  on(event: string, handler: MessageHandler): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }

    this.listeners.get(event)!.add(handler);

    return () => {
      this.listeners.get(event)?.delete(handler);
    };
  }

  private emitInternal(event: string, data: any): void {
    this.listeners.get(event)?.forEach((handler) => handler(data));
  }

  disconnect(): void {
    this.shouldReconnect = false;

    if (this.reconnectTimeout !== null) {
      window.clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }

    this.targetUrl = null;
    this.reconnectAttempts = 0;
  }
}

export const socketService = new SocketService();
