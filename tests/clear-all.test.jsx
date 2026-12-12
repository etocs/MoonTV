/* eslint-env jest */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import ClearAllButton from '@/components/ClearAllButton';

const originalFetch = global.fetch;
const originalConfig = window.RUNTIME_CONFIG;

function client(storage) {
  window.RUNTIME_CONFIG = { STORAGE_TYPE: storage };
  let db;
  jest.isolateModules(() => {
    db = require('@/lib/db.client');
  });
  return db;
}

beforeEach(() => {
  global.fetch = jest.fn();
  jest.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => {
  localStorage.clear();
  window.RUNTIME_CONFIG = originalConfig;
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

test.each([
  ['clearAllPlayRecords', 'playrecords', 'moontv_play_records'],
  ['clearAllFavorites', 'favorites', 'moontv_favorites'],
  ['clearSearchHistory', 'searchhistory', 'moontv_search_history'],
])('%s only clears the selected list on success', async (action, path, key) => {
  localStorage.setItem('other', 'keep');
  localStorage.setItem(key, 'saved');
  await client('localstorage')[action]();
  expect(localStorage.getItem(key)).toBeNull();
  expect(localStorage.getItem('other')).toBe('keep');
  expect(fetch).not.toHaveBeenCalled();

  const db = client('redis');
  fetch
    .mockResolvedValueOnce({ ok: false, status: 401 })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: false }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) });

  await expect(db[action]()).rejects.toThrow();
  await expect(db[action]()).rejects.toThrow();
  await expect(db[action]()).resolves.toBeUndefined();
  expect(fetch).toHaveBeenCalledWith(`/api/${path}`, { method: 'DELETE' });
});

test('cancelling does not delete anything', () => {
  window.confirm.mockReturnValue(false);
  const onClear = jest.fn();
  render(<ClearAllButton label='收藏' onClear={onClear} />);
  fireEvent.click(screen.getByRole('button', { name: '清空收藏' }));
  expect(onClear).not.toHaveBeenCalled();
});

test('a failed clear keeps the list, and a confirmed retry removes it', async () => {
  const { clearAllFavorites } = client('redis');
  const removeItems = jest.fn();
  const onClear = async () => {
    await clearAllFavorites();
    removeItems();
  };
  fetch
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) });
  render(<ClearAllButton label='收藏' onClear={onClear} />);
  const button = screen.getByRole('button');
  fireEvent.click(button);
  expect(button).toBeDisabled();
  fireEvent.click(button);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    '请刷新核对或重试'
  );
  expect(removeItems).not.toHaveBeenCalled();
  fireEvent.click(button);
  await waitFor(() => expect(removeItems).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole('alert')).toBeNull();
});
