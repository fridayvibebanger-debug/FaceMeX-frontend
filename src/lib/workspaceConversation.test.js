import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildWorkspaceConversationMessages } from './workspaceConversation.js';
import { buildWorkspaceModeInstruction } from './workspaceResponse.js';

test('preserves active conversation order, system guidance, and the latest prompt', () => {
  const messages = buildWorkspaceConversationMessages(
    [
      { role: 'user', content: 'Help me prepare for an interview.' },
      { role: 'assistant', content: 'What role are you applying for?' },
      { role: 'user', content: 'A cashier position.' },
    ],
    'Yes, give me practice questions.',
    'Use the conversation to understand follow-ups.',
  );

  assert.deepEqual(messages, [
    { role: 'system', content: 'Use the conversation to understand follow-ups.' },
    { role: 'user', content: 'Help me prepare for an interview.' },
    { role: 'assistant', content: 'What role are you applying for?' },
    { role: 'user', content: 'A cashier position.' },
    { role: 'user', content: 'Yes, give me practice questions.' },
  ]);
});

test('omits deleted and invalid history and bounds the retained context', () => {
  const history = [
    { role: 'user', content: 'Deleted details.', deletedFromChat: true },
    { role: 'system', content: 'Unexpected history role.' },
    { role: 'user', content: 'x'.repeat(30001) },
    { role: 'assistant', content: 'Recent answer.' },
  ];

  assert.deepEqual(
    buildWorkspaceConversationMessages(history, 'Continue.', 'Assistant rules.'),
    [
      { role: 'system', content: 'Assistant rules.' },
      { role: 'assistant', content: 'Recent answer.' },
      { role: 'user', content: 'Continue.' },
    ],
  );
});

test('includes attached document text when building follow-up history', () => {
  const messages = buildWorkspaceConversationMessages(
    [{
      role: 'user',
      content: 'Summarize this document.',
      images: [{
        name: 'study-notes.txt',
        type: 'text/plain',
        documentText: 'Photosynthesis converts light energy into chemical energy.',
      }],
    }],
    'Explain the second paragraph.',
  );

  assert.equal(messages[0].content, [
    'Summarize this document.',
    '--- study-notes.txt ---',
    'Photosynthesis converts light energy into chemical energy.',
  ].join('\n'));
});

test('preserves the selected mode in the system message sent with the latest prompt', () => {
  for (const mode of ['student', 'teacher', 'career']) {
    const modeInstruction = buildWorkspaceModeInstruction(mode);
    const messages = buildWorkspaceConversationMessages(
      [],
      'Help me with this task.',
      modeInstruction,
    );

    assert.equal(messages[0].role, 'system');
    assert.match(messages[0].content, new RegExp(`ACTIVE FACEMEX RESPONSE MODE: ${mode.toUpperCase()}`));
    assert.deepEqual(messages[messages.length - 1], {
      role: 'user',
      content: 'Help me with this task.',
    });
  }
});
