export interface ApiUser {
  id: string;
  label: string;
  isGuest: boolean;
}

interface AccountResponse {
  id: string;
  label: string;
}

export interface ApiRoomMember {
  userId: string;
  label: string;
  ready: boolean;
  connected: boolean;
}

export interface ApiPoint {
  x: number;
  y: number;
}

export interface ApiStroke {
  points: ApiPoint[];
}

export interface ApiDrawing {
  inputVersion: 1;
  strokes: ApiStroke[];
}

export interface ApiRoundPrompt {
  roundId: string;
  startsAt: string;
  endsAt: string;
  referenceEdges: {
    points: ApiPoint[];
  }[];
}

export interface ApiRoomView {
  roomId: string;
  hostId: string;
  members: ApiRoomMember[];
  prompt: ApiRoundPrompt | null;
  publication: unknown | null;
}

async function request<T>(
  endpoint: string,
  method = 'GET',
  body?: unknown
): Promise<T> {
  const response = await fetch(`/api${endpoint}`, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const result = await response.json().catch(() => null);
    const message =
      result?.message ||
      result?.error ||
      `Request failed (${response.status})`;

    throw new Error(
      Array.isArray(message) ? message.join(', ') : message
    );
  }

  return response.json() as Promise<T>;
}

export const api = {
  login(email: string, password: string): Promise<AccountResponse> {
    return request('/auth/login', 'POST', { email, password });
  },

  signup(
    email: string,
    password: string,
    label: string
  ): Promise<AccountResponse> {
    return request('/auth/signup', 'POST', { email, password, label });
  },

  guest(): Promise<ApiUser> {
    return request('/dev/session', 'POST');
  },

  me(): Promise<ApiUser> {
    return request('/auth/me');
  },

  logout(): Promise<{ loggedOut: boolean }> {
    return request('/auth/logout', 'POST');
  },

  createRoom(): Promise<ApiRoomView> {
    return request('/rooms', 'POST');
  },

  getRoom(roomId: string): Promise<ApiRoomView> {
    return request(`/rooms/${encodeURIComponent(roomId)}`);
  },

  joinRoom(roomId: string): Promise<ApiRoomView> {
    return request(`/rooms/${encodeURIComponent(roomId)}/join`, 'POST');
  },

  setRoomReady(
    roomId: string,
    ready: boolean
  ): Promise<ApiRoomView> {
    return request(
      `/rooms/${encodeURIComponent(roomId)}/ready`,
      'POST',
      { ready }
    );
  },

  startRoom(roomId: string): Promise<ApiRoomView> {
    return request(`/rooms/${encodeURIComponent(roomId)}/start`, 'POST');
  },

  leaveRoom(roomId: string): Promise<{ left: true }> {
    return request(`/rooms/${encodeURIComponent(roomId)}/leave`, 'POST');
  },

  submitDrawing(
    roundId: string,
    drawing: ApiDrawing
  ): Promise<unknown> {
    return request(
      `/rounds/${encodeURIComponent(roundId)}/submission`,
      'POST',
      drawing
    );
  },

  getRoundResult(roundId: string): Promise<unknown> {
    return request(
      `/rounds/${encodeURIComponent(roundId)}/result`
    );
  },
};
