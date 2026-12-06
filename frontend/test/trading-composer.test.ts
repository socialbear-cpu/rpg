import { describe, expect, it } from 'vitest';
import { reviewTradeOffer } from '../src/features/trading/trade-composer';
import type { TradeInventoryStack } from '../src/api';

const stacks: TradeInventoryStack[] = [{ stack_id: 'stack', item_id: 'item', item_name: 'Poção', quantity: 3, metadata: {} }];

describe('trade composer review', () => {
  it.each<[Record<string, number>, Record<string, number>, string, boolean]>([
    [{}, {}, 'empty', false],
    [{ stack: 1 }, {}, 'gift', true],
    [{}, { stack: 2 }, 'request', true],
    [{ stack: 1 }, { stack: 2 }, 'exchange', true],
  ])('classifies the actual inventory lines: %j / %j', (sender, recipient, kind, valid) => {
    const review = reviewTradeOffer(stacks, stacks, sender, recipient);
    expect(review.kind).toBe(kind);
    expect(review.valid).toBe(valid);
    expect(review.offeredQuantity).toBe(sender.stack ?? 0);
    expect(review.requestedQuantity).toBe(recipient.stack ?? 0);
    expect(review.senderLines).toEqual(sender.stack ? [{ stack_id: 'stack', quantity: sender.stack }] : []);
  });

  it.each([NaN, Infinity, -1, 0.5, 4, 2147483648])('rejects invalid quantities on either side: %s', quantity => {
    expect(reviewTradeOffer(stacks, stacks, { stack: quantity }, {}).valid).toBe(false);
    expect(reviewTradeOffer(stacks, stacks, {}, { stack: quantity }).valid).toBe(false);
  });

  it('rejects nonzero selections from an inventory that is no longer displayed', () => {
    const review = reviewTradeOffer(stacks, stacks, { obsolete: 2 }, {});
    expect(review.valid).toBe(false);
    expect(review.senderLines).toEqual([]);
    expect(review.offeredQuantity).toBe(0);
    expect(reviewTradeOffer(stacks, stacks, { obsolete: 0, stack: 1 }, {}).valid).toBe(true);
  });

  it('applies the backend limit across both sides without truncating the payload', () => {
    const inventory = Array.from({ length: 101 }, (_, i) => ({ ...stacks[0]!, stack_id: `stack_${i}` }));
    const selection = Object.fromEntries(inventory.slice(0, 100).map(stack => [stack.stack_id, 1]));
    expect(reviewTradeOffer(inventory, inventory, selection, {}).valid).toBe(true);
    expect(reviewTradeOffer(inventory, inventory, selection, { stack_100: 1 }).valid).toBe(false);
  });
});
