import type {
  CurrencyConfigurationResult, CurrencyExchangeInput, CurrencyExchangeReceipt,
  CurrencyRateInput, SystemCurrencyInput, SystemCurrencyWallet,
} from '@rpg/contracts/http/currencies';
import { authenticatedRequest, jsonRequest } from './client';

const system = (id: string, owner = false) => '/api/v1' + (owner ? '/owner' : '') + '/game-systems/' + encodeURIComponent(id);
const wallet = (id: string, character: string) => system(id) + '/characters/' + encodeURIComponent(character) + '/wallet';

export function getCurrencies(id: string) {
  return authenticatedRequest<SystemCurrencyWallet>(system(id) + '/currencies');
}

export function getWallet(id: string, character: string, page: number, currency: string) {
  const query = new URLSearchParams({ page: String(page) });
  if (currency) query.set('currency_id', currency);
  return authenticatedRequest<SystemCurrencyWallet>(wallet(id, character) + '?' + query);
}

export function saveCurrency(id: string, input: SystemCurrencyInput) {
  return jsonRequest<CurrencyConfigurationResult>(system(id, true) + '/currencies', 'PUT', input);
}

export function saveCurrencyRate(id: string, input: CurrencyRateInput) {
  return jsonRequest<CurrencyConfigurationResult>(system(id, true) + '/currency-rates', 'PUT', input);
}

export function exchangeCurrency(id: string, character: string, input: CurrencyExchangeInput) {
  return jsonRequest<CurrencyExchangeReceipt>(wallet(id, character) + '/exchanges', 'POST', input);
}
