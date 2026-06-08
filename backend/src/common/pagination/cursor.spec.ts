import { decodeCursor, encodeCursor } from './cursor';

describe('cursor', () => {
  const identifier = '019ea5b5-2c4a-7715-9a32-1ccfd53001f7';

  it('round-trips an identifier through encode and decode', () => {
    expect(decodeCursor(encodeCursor(identifier))).toBe(identifier);
  });

  it('produces a url-safe opaque token', () => {
    const token = encodeCursor(identifier);

    expect(token).not.toContain('+');
    expect(token).not.toContain('/');
    expect(token).not.toMatch(/=$/);
  });
});
