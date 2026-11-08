import { expect, test } from 'vitest';
import { safeExternalUrl } from '@/shared/utils/externalUrl';

test('WEB-URL-001 http(s) links typed by users are opened as normalized URLs', () => {
  expect(safeExternalUrl(' https://meet.example.com/room?id=1 ')).toBe(
    'https://meet.example.com/room?id=1',
  );
  expect(safeExternalUrl('http://zoom.example.com/j/1')).toBe('http://zoom.example.com/j/1');
});

test('WEB-URL-002 script, data and credential-bearing links are never opened', () => {
  for (const value of [
    'javascript:alert(1)',
    ' JavaScript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'https://user:secret@example.com',
    'meet.example.com/room',
    '',
    null,
    undefined,
  ])
    expect(safeExternalUrl(value)).toBeNull();
});
