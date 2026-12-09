export interface VerifiedPurchase {
  productId: string;
  status: 'purchased' | 'cancelled' | 'pending' | 'failed';
  verification: 'server_verified' | 'unverified';
  entitlementId?: string;
}

export interface RewardedAdResult {
  status: 'completed' | 'skipped' | 'failed' | 'unavailable';
  verification: 'server_verified' | 'unverified';
  rewardId?: string;
}

export interface SlidewildNativeBridge {
  platform: 'android';
  billing?: {
    purchase(productId: string): Promise<VerifiedPurchase>;
    restore(): Promise<VerifiedPurchase[]>;
  };
  ads?: {
    showRewarded(placement: string): Promise<RewardedAdResult>;
  };
}

declare global {
  interface Window {
    slidewildNativeBridge?: SlidewildNativeBridge;
  }
}

export interface MonetizationReadiness {
  androidBridgeAvailable: boolean;
  billingAvailable: boolean;
  rewardedAdsAvailable: boolean;
  explanation: string;
}

export function getMonetizationReadiness(): MonetizationReadiness {
  if (typeof window === 'undefined') {
    return {
      androidBridgeAvailable: false,
      billingAvailable: false,
      rewardedAdsAvailable: false,
      explanation: 'Store purchases and ads require a configured Android app and provider accounts.',
    };
  }
  const bridge = window.slidewildNativeBridge;
  const androidBridgeAvailable = bridge?.platform === 'android';
  const billingAvailable = androidBridgeAvailable && typeof bridge.billing?.purchase === 'function';
  const rewardedAdsAvailable = androidBridgeAvailable && typeof bridge.ads?.showRewarded === 'function';
  return {
    androidBridgeAvailable,
    billingAvailable,
    rewardedAdsAvailable,
    explanation: androidBridgeAvailable
      ? 'The Android bridge is present. Real Play Console products and verified provider callbacks are still required.'
      : 'This repository is a browser game with no Android wrapper, Google Play Billing client, or ad SDK configured.',
  };
}

export async function requestVerifiedPurchase(productId: string): Promise<VerifiedPurchase> {
  const bridge = typeof window === 'undefined' ? undefined : window.slidewildNativeBridge;
  if (!productId || bridge?.platform !== 'android' || !bridge.billing) {
    return { productId, status: 'failed', verification: 'unverified' };
  }
  try {
    const result = await bridge.billing.purchase(productId);
    if (
      result.productId !== productId ||
      result.status !== 'purchased' ||
      result.verification !== 'server_verified' ||
      !result.entitlementId
    ) {
      return { ...result, verification: 'unverified' };
    }
    return result;
  } catch {
    return { productId, status: 'failed', verification: 'unverified' };
  }
}

export async function restoreVerifiedPurchases(): Promise<VerifiedPurchase[]> {
  const bridge = typeof window === 'undefined' ? undefined : window.slidewildNativeBridge;
  if (bridge?.platform !== 'android' || !bridge.billing) return [];
  try {
    const results = await bridge.billing.restore();
    return results.filter(
      (item) => item.status === 'purchased' && item.verification === 'server_verified' && Boolean(item.entitlementId),
    );
  } catch {
    return [];
  }
}

export async function showVerifiedRewardedAd(placement: string): Promise<RewardedAdResult> {
  const bridge = typeof window === 'undefined' ? undefined : window.slidewildNativeBridge;
  if (!placement || bridge?.platform !== 'android' || !bridge.ads) {
    return { status: 'unavailable', verification: 'unverified' };
  }
  try {
    const result = await bridge.ads.showRewarded(placement);
    if (result.status !== 'completed' || result.verification !== 'server_verified' || !result.rewardId) {
      return { ...result, verification: 'unverified' };
    }
    return result;
  } catch {
    return { status: 'failed', verification: 'unverified' };
  }
}
