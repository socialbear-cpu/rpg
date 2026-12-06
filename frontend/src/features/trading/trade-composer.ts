import type { TradeInventoryStack, TradeOfferLineInput } from '../../api';

export function reviewTradeOffer(
  senderStacks: TradeInventoryStack[], recipientStacks: TradeInventoryStack[],
  senderSelection: Record<string, number>, recipientSelection: Record<string, number>,
) {
  let invalidQuantity = false;
  function selectedLines(stacks: TradeInventoryStack[], selection: Record<string, number>): TradeOfferLineInput[] {
    const inventory = new Map(stacks.map(stack => [stack.stack_id, stack]));
    const lines: TradeOfferLineInput[] = [];
    for (const [stackId, quantity] of Object.entries(selection)) {
      if (quantity === 0) continue;
      const stack = inventory.get(stackId);
      if (!stack || !Number.isInteger(quantity) || quantity < 1 || quantity > Math.min(stack.quantity, 2_147_483_647)) {
        invalidQuantity = true;
        continue;
      }
      lines.push({ stack_id: stackId, quantity });
    }
    return lines;
  }
  const senderLines = selectedLines(senderStacks, senderSelection);
  const recipientLines = selectedLines(recipientStacks, recipientSelection);
  const offeredQuantity = senderLines.reduce((sum, line) => sum + line.quantity, 0);
  const requestedQuantity = recipientLines.reduce((sum, line) => sum + line.quantity, 0);
  const kind = senderLines.length > 0 ? recipientLines.length > 0 ? 'exchange' : 'gift' : recipientLines.length > 0 ? 'request' : 'empty';
  const error = invalidQuantity ? 'Revise as quantidades selecionadas; use números inteiros dentro do estoque disponível.'
    : senderLines.length + recipientLines.length > 100 ? 'A proposta pode incluir até 100 seleções de itens.' : null;
  return { senderLines, recipientLines, offeredQuantity, requestedQuantity, kind, error, valid: !error && kind !== 'empty' };
}
