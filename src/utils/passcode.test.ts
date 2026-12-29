import test from 'node:test';
import assert from 'node:assert/strict';
import { createPasscodeConfig, isValidPin, verifyPasscode } from './passcode.ts';

test('isValidPin allows only 4 to 6 numeric digits', () => {
  assert.equal(isValidPin('1234'), true);
  assert.equal(isValidPin('123456'), true);
  assert.equal(isValidPin('123'), false);
  assert.equal(isValidPin('1234567'), false);
  assert.equal(isValidPin('12ab'), false);
});

test('createPasscodeConfig hashes PIN with salt and verifies accurately', async () => {
  const config = await createPasscodeConfig('4829', 5);
  assert.equal(config.autoLockMinutes, 5);
  assert.ok(config.salt.length >= 16);
  assert.notEqual(config.hash, '4829');
  assert.equal(await verifyPasscode('4829', config), true);
  assert.equal(await verifyPasscode('0000', config), false);
  assert.equal(await verifyPasscode('482', config), false);
});
