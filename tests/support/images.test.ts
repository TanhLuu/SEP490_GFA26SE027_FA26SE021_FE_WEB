import { expect, test } from 'vitest';
import {
  supportFileError,
  SUPPORT_FILE_MAX_BYTES as max,
} from '@/features/platform/model/supportFiles';
const file = (size: number, name = 'image.png', type = 'image/png') =>
  new File([new Uint8Array(size)], name, { type });
test('WEB-SUPPORT-007 [B] accepts exactly three images and the 2 MiB size limit', () => {
  expect(supportFileError([file(max), file(1), file(1)])).toBeNull();
});
test('WEB-SUPPORT-008 [B] rejects a fourth image', () => {
  expect(supportFileError(Array.from({ length: 4 }, () => file(1)))).not.toBeNull();
});
test('WEB-SUPPORT-009 [B] rejects empty and oversized images', () => {
  expect(supportFileError([file(0)])).not.toBeNull();
  expect(supportFileError([file(max + 1)])).not.toBeNull();
});
test('WEB-SUPPORT-010 [A] rejects PDF even when named as an image', () => {
  expect(supportFileError([file(1, 'image.png', 'application/pdf')])).not.toBeNull();
});
