import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getMonetizationReadiness,
  requestVerifiedPurchase,
  restoreVerifiedPurchases,
  showVerifiedRewardedAd,
} from './monetization';

test('browser builds expose no simulated store or ad success', async () => {
  assert.equal(getMonetizationReadiness().androidBridgeAvailable, false);
  assert.deepEqual(await requestVerifiedPurchase('example_product'), {
    productId: 'example_product',
    status: 'failed',
    verification: 'unverified',
  });
  assert.deepEqual(await restoreVerifiedPurchases(), []);
  assert.deepEqual(await showVerifiedRewardedAd('post_race_bonus'), {
    status: 'unavailable',
    verification: 'unverified',
  });
});
