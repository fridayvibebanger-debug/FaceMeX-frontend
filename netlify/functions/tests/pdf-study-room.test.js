import test from 'node:test';
import assert from 'node:assert/strict';
import { getBearerToken, readStudyRoomConfig } from '../pdf-study-room.js';

test('reads only bearer study-room sessions', () => {
  assert.equal(getBearerToken({ authorization: 'Bearer signed-token' }), 'signed-token');
  assert.equal(getBearerToken({ Authorization: 'Basic signed-token' }), '');
  assert.equal(getBearerToken({}), '');
});

test('requires server-only Study Room media configuration', () => {
  assert.throws(
    () => readStudyRoomConfig({
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_ANON_KEY: 'public-anon-key',
    }),
    (error) => {
      assert.equal(error.statusCode, 503);
      assert.match(error.message, /SUPABASE_SERVICE_ROLE_KEY/);
      assert.doesNotMatch(error.message, /public-anon-key/);
      return true;
    },
  );
});
