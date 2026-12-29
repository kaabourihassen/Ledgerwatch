import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App.js';

describe('App', () => {
  it('renders the LedgerWatch heading', () => {
    expect(renderToString(<App />)).toMatch(/<h1[^>]*>LedgerWatch<\/h1>/);
  });
});
