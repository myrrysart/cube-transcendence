export interface RoomMember {
  userId: string;
  label: string;
  ready: boolean;
  connected: boolean;
}

export interface RoomView {
  roomId: string;
  hostId: string;
  members: RoomMember[];
  prompt: {
    roundId: string;
    startsAt: string;
    endsAt: string;
    referenceEdges: {
      points: number[][];
    }[];
  } | null;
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
    headers: body
      ? { 'Content-Type': 'application/json' }
      : undefined,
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

export const roomsApi = {
  create(): Promise<RoomView> {
    return request('/rooms', 'POST');
  },

  get(roomId: string): Promise<RoomView> {
    return request(`/rooms/${roomId}`);
  },

  join(roomId: string): Promise<RoomView> {
    return request(`/rooms/${roomId}/join`, 'POST');
  },

  ready(roomId: string, ready: boolean): Promise<RoomView> {
    return request(`/rooms/${roomId}/ready`, 'POST', { ready });
  },

  start(roomId: string): Promise<RoomView> {
    return request(`/rooms/${roomId}/start`, 'POST');
  },

  leave(roomId: string): Promise<{ left: true }> {
    return request(`/rooms/${roomId}/leave`, 'POST');
  },
};
