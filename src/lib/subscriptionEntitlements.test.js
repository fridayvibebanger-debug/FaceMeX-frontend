import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getWorkspaceAttachmentLimit,
  isTierAtLeast,
  resolveSubscriptionTier,
  resolveWorkspaceAccessTier,
  resolveTeacherSubscriptionPlan,
} from './subscriptionEntitlements.js';

test('sets workspace image and document limits by subscription tier', () => {
  assert.equal(getWorkspaceAttachmentLimit('free'), 1);
  assert.equal(getWorkspaceAttachmentLimit('plus'), 3);
  assert.equal(getWorkspaceAttachmentLimit('pro'), 10);
  assert.equal(getWorkspaceAttachmentLimit('creator'), 10);
});

test('keeps a lifetime Pro profile active when its expiry is null', () => {
  assert.equal(resolveSubscriptionTier({
    tier: 'pro',
    is_pro: true,
    is_active: true,
    subscription_status: 'lifetime',
    subscription_plan: 'pro',
    membership: 'pro',
    subscription_tier: 'exclusive',
    subscription_expires_at: null,
  }), 'pro');
});

test('uses active subscription fields when the canonical tier is stale Free', () => {
  assert.equal(resolveSubscriptionTier({
    tier: 'free',
    is_pro: true,
    is_active: true,
    subscription_status: 'active',
    subscription_plan: 'pro',
    subscription_expires_at: null,
  }), 'pro');
});

test('does not preserve Pro after an explicit expired subscription', () => {
  assert.equal(resolveSubscriptionTier({
    tier: 'pro',
    is_pro: true,
    is_active: true,
    subscription_status: 'expired',
    subscription_plan: 'pro',
    subscription_expires_at: '2020-01-01T00:00:00.000Z',
  }, 'free'), 'free');
});

test('preserves Plus when a higher Pro subscription has expired', () => {
  assert.equal(resolveSubscriptionTier({
    tier: 'pro',
    is_pro: true,
    is_active: false,
    subscription_status: 'expired',
    subscription_plan: 'pro',
    membership: 'plus',
    subscription_expires_at: '2020-01-01T00:00:00.000Z',
  }), 'plus');
});

test('does not let the conflicting subscription_tier field elevate Pro to Exclusive', () => {
  assert.equal(resolveSubscriptionTier({
    tier: 'pro',
    is_pro: true,
    is_active: true,
    subscription_status: 'lifetime',
    subscription_plan: 'pro',
    membership: 'pro',
    subscription_tier: 'exclusive',
    subscription_expires_at: null,
  }), 'pro');
});

test('keeps canceled subscriptions active until their paid-through date', () => {
  assert.equal(resolveSubscriptionTier({
    tier: 'pro',
    is_active: true,
    subscription_status: 'canceled',
    subscription_plan: 'pro',
    subscription_expires_at: '2099-01-01T00:00:00.000Z',
  }, 'free', Date.parse('2026-01-01T00:00:00.000Z')), 'pro');
});

test('keeps tier hierarchy consistent for frontend and server checks', () => {
  assert.equal(isTierAtLeast('pro', 'pro'), true);
  assert.equal(isTierAtLeast('business', 'pro'), true);
  assert.equal(isTierAtLeast('plus', 'pro'), false);
});

test('grants invited learners Pro access without elevating their teacher role', () => {
  const profile = {
    tier: 'free',
    is_active: true,
    subscription_plan: null,
    subscription_status: null,
  };
  assert.equal(resolveWorkspaceAccessTier(profile, 'free', true), 'pro');
  assert.equal(resolveTeacherSubscriptionPlan(profile), null);
});

test('teacher learner access never downgrades a separately paid tier', () => {
  assert.equal(resolveWorkspaceAccessTier({ tier: 'business' }, 'business', true), 'business');
  assert.equal(resolveWorkspaceAccessTier({ tier: 'plus' }, 'plus', true), 'pro');
  assert.equal(resolveWorkspaceAccessTier({ tier: 'free' }, 'free', false), 'free');
});

test('grants teacher workspace access only for an active, unexpired teacher plan', () => {
  const profile = {
    subscription_plan: 'teacher_30_learners',
    subscription_status: 'active',
    is_active: true,
    subscription_expires_at: '2027-01-01T00:00:00.000Z',
  };
  assert.equal(resolveTeacherSubscriptionPlan(profile, Date.parse('2026-12-01T00:00:00.000Z')), 'teacher_30_learners');
  assert.equal(resolveTeacherSubscriptionPlan({ ...profile, subscription_status: 'expired' }), null);
  assert.equal(resolveTeacherSubscriptionPlan({ ...profile, subscription_plan: 'pro' }), null);
});

test('grants both supported teacher learner plans', () => {
  const now = Date.parse('2026-12-01T00:00:00.000Z');
  for (const plan of ['teacher_30_learners', 'teacher_50_learners']) {
    assert.equal(resolveTeacherSubscriptionPlan({
      subscription_plan: plan,
      subscription_status: 'active',
      is_active: true,
      subscription_expires_at: '2027-01-01T00:00:00.000Z',
    }, now), plan);
  }
});

test('resolves the full lifetime entitlement and 50-learner Teachers Plan together', () => {
  const profile = {
    tier: 'exclusive',
    membership: 'exclusive',
    subscription_tier: 'exclusive',
    is_pro: true,
    is_active: true,
    subscription_plan: 'teacher_50_learners',
    subscription_status: 'lifetime',
    subscription_expires_at: null,
  };
  assert.equal(resolveSubscriptionTier(profile), 'exclusive');
  assert.equal(resolveTeacherSubscriptionPlan(profile), 'teacher_50_learners');
});
