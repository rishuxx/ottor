/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Format currency to Indian Rupee with standard Indian grouping (e.g. ₹60,000, ₹1,50,000)
 */
export function formatINR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return '₹0';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Format uptime seconds into human-readable hours and minutes
 */
export function formatUptime(seconds: number): string {
  if (!seconds || seconds <= 0) return '0m';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m ${secs}s`;
}

/**
 * Format hours duration (e.g. 10.5 -> "10h 30m" or "10.5 hrs")
 */
export function formatDuration(hours: number): string {
  if (!hours) return '0 hrs';
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (m === 0) return `${h} hrs`;
  return `${h}h ${m}m`;
}

