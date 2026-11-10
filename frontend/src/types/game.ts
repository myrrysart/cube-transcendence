export interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export interface PaddleState {
  y: number;
  height: number;
  width: number;
}

export interface GameState {
  ball: BallState;
  leftPaddle: PaddleState;
  rightPaddle: PaddleState;
  score: {
    left: number;
    right: number;
  };
  table: {
    width: number;
    height: number;
  };
  status: 'waiting' | 'countdown' | 'playing' | 'paused' | 'ended';
  winner?: 'left' | 'right';
}

export type PlayerRole = 'left' | 'right' | 'spectator';

export type ClientInput = 'UP' | 'DOWN' | 'STOP';
