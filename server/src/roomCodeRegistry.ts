const codeToRoomId = new Map<string, string>();

export function registerRoomCode(code: string, roomId: string): void {
  codeToRoomId.set(code.toUpperCase(), roomId);
}

export function unregisterRoomCode(code: string): void {
  codeToRoomId.delete(code.toUpperCase());
}

export function resolveRoomCode(code: string): string | undefined {
  return codeToRoomId.get(code.toUpperCase());
}

function randomChar(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ2346789';
  return chars[Math.floor(Math.random() * chars.length)]!;
}

export function generateRoomCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i++) code += randomChar();
  return code;
}
