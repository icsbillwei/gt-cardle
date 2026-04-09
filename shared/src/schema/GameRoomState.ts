import { Schema, type } from '@colyseus/schema';

export class LaneState extends Schema {
  @type('string') sessionId = '';
  @type('string') displayName = 'Player';
  @type('boolean') connected = true;
  @type('boolean') ready = false;
  @type('uint8') guessCount = 0;
  @type('boolean') finished = false;
  @type('boolean') gaveUp = false;
  @type('boolean') wonExact = false;
  @type('uint32') finishElapsedSeconds = 0;
}

export class GameRoomState extends Schema {
  @type('string') phase = 'lobby';
  @type('string') mode = 'singleplayer';
  @type('string') roomCode = '';
  @type('string') carTypeFilter = 'Road';
  @type('string') datasetVersion = '';
  @type('string') hostSessionId = '';
  @type(LaneState) lane0 = new LaneState();
  @type(LaneState) lane1 = new LaneState();
  @type('uint8') spectatorCount = 0;
  @type('string') revealTargetJson = '';
  @type('uint32') serverElapsedSeconds = 0;
  @type('string') resultsJson = '';
}
