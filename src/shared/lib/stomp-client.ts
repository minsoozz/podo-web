import { webSocketBaseUrl } from '@/shared/api/client';

interface StompFrame {
  body: string;
  command: string;
  headers: Record<string, string>;
}

interface StompClientOptions<TMessage> {
  accessToken: string;
  additionalSubscriptions?: {
    onMessage: (message: unknown) => void;
    topic: string;
  }[];
  onConnect: () => void;
  onDisconnect?: () => void;
  onError?: (message: string) => void;
  onMessage: (message: TMessage) => void;
  topic: string;
}

function serializeFrame(command: string, headers: Record<string, string>, body = '') {
  const headerLines = Object.entries(headers).map(([key, value]) => `${key}:${value}`);
  return `${command}\n${headerLines.join('\n')}\n\n${body}\0`;
}

function parseFrame(frame: string): StompFrame | null {
  const trimmed = frame.trim();

  if (!trimmed) {
    return null;
  }

  const [head, ...bodyParts] = frame.split('\n\n');
  const [command, ...headerLines] = head.split('\n');

  if (!command) {
    return null;
  }

  const headers = headerLines.reduce<Record<string, string>>((accumulator, line) => {
    const separatorIndex = line.indexOf(':');

    if (separatorIndex === -1) {
      return accumulator;
    }

    accumulator[line.slice(0, separatorIndex)] = line.slice(separatorIndex + 1);
    return accumulator;
  }, {});

  return {
    body: bodyParts.join('\n\n').replace(/\0$/, ''),
    command,
    headers,
  };
}

export class StompSubscriptionClient<TMessage> {
  private readonly options: StompClientOptions<TMessage>;
  private readonly socket: WebSocket;
  private connected = false;
  private subscribed = false;

  constructor(options: StompClientOptions<TMessage>) {
    this.options = options;
    this.socket = new WebSocket(webSocketBaseUrl);
    this.socket.onopen = this.handleOpen;
    this.socket.onmessage = this.handleMessage;
    this.socket.onerror = this.handleSocketError;
    this.socket.onclose = this.handleClose;
  }

  disconnect() {
    if (this.socket.readyState === WebSocket.OPEN && this.connected) {
      this.socket.send(serializeFrame('DISCONNECT', {}));
    }
    this.socket.close();
  }

  send(destination: string, payload: unknown) {
    if (!this.connected || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error('채팅 서버 연결이 아직 완료되지 않았습니다.');
    }

    this.socket.send(serializeFrame('SEND', {
      'content-type': 'application/json',
      destination,
    }, JSON.stringify(payload)));
  }

  private readonly handleOpen = () => {
    this.socket.send(serializeFrame('CONNECT', {
      'accept-version': '1.2',
      Authorization: `Bearer ${this.options.accessToken}`,
      'heart-beat': '10000,10000',
    }));
  };

  private readonly handleMessage = (event: MessageEvent<string>) => {
    const chunks = event.data.split('\0').filter(Boolean);

    for (const chunk of chunks) {
      const frame = parseFrame(chunk);

      if (!frame) {
        continue;
      }

      if (frame.command === 'CONNECTED') {
        this.connected = true;
        this.options.onConnect();
        if (!this.subscribed) {
          this.subscribed = true;
          this.subscriptions.forEach((subscription) => {
            this.socket.send(serializeFrame('SUBSCRIBE', {
              destination: subscription.topic,
              id: subscription.id,
            }));
          });
        }
        continue;
      }

      if (frame.command === 'MESSAGE') {
        try {
          const subscription = this.subscriptions.find((item) => item.id === frame.headers.subscription) ?? this.subscriptions[0];
          subscription.onMessage(JSON.parse(frame.body));
        } catch {
          this.options.onError?.('채팅 메시지를 해석하지 못했습니다.');
        }
        continue;
      }

      if (frame.command === 'ERROR') {
        this.options.onError?.(frame.headers.message ?? frame.body ?? '채팅 연결 중 오류가 발생했습니다.');
      }
    }
  };

  private readonly handleSocketError = () => {
    this.options.onError?.('채팅 서버와 연결하지 못했습니다.');
  };

  private readonly handleClose = () => {
    this.connected = false;
    this.subscribed = false;
    this.options.onDisconnect?.();
  };

  private get subscriptions() {
    return [
      {
        id: 'sub-0',
        onMessage: (message: unknown) => this.options.onMessage(message as TMessage),
        topic: this.options.topic,
      },
      ...(this.options.additionalSubscriptions ?? []).map((subscription, index) => ({
        ...subscription,
        id: `sub-${index + 1}`,
      })),
    ];
  }
}
