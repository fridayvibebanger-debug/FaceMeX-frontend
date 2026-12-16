import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tokenizeWorkspaceInline } from './workspaceMarkdown.js';

test('decodes common HTML entities in rendered text and links without changing code', () => {
  assert.deepEqual(
    tokenizeWorkspaceInline('A &amp; B &lt; C &#x1F600; `&amp;` [Read &amp; learn](https://example.test/?x=1&amp;y=2)'),
    [
      { type: 'text', text: 'A & B < C 😀 ' },
      { type: 'code', text: '&amp;' },
      { type: 'text', text: ' ' },
      { type: 'link', text: 'Read & learn', href: 'https://example.test/?x=1&y=2' },
    ],
  );
  assert.deepEqual(tokenizeWorkspaceInline('&unknown;'), [{ type: 'text', text: '&unknown;' }]);
});