import test from 'node:test';
import assert from 'node:assert/strict';
import type { TaskItem } from '../types';
import {
  buildShareInviteUrl,
  computeTaskStats,
  extractSixDigitCode,
  filterTasks,
  formatRoomCode,
} from './roomLogic';

test('extractSixDigitCode handles raw, spaced, and invite URLs including Cloud Run hosts', () => {
  assert.equal(extractSixDigitCode('849201'), '849201');
  assert.equal(extractSixDigitCode('849 201'), '849201');
  assert.equal(extractSixDigitCode('pingpal.app/join/849201'), '849201');
  assert.equal(
    extractSixDigitCode(
      'https://ais-dev-avtxuw4mvvtdawcbw6ruy2-788509315883.asia-southeast1.run.app/?code=849201'
    ),
    '849201'
  );
  assert.equal(extractSixDigitCode('Join code: 123 456!'), '123456');
  assert.equal(extractSixDigitCode('   '), '');
});

test('formatRoomCode and buildShareInviteUrl format consistently', () => {
  assert.equal(formatRoomCode('849201'), '849 201');
  assert.equal(formatRoomCode('849 201'), '849 201');
  assert.equal(
    buildShareInviteUrl('https://pingpal.example.com/', '849201'),
    'https://pingpal.example.com/?code=849201'
  );
});

const sampleTasks: TaskItem[] = [
  {
    id: 't1',
    listId: 'l1',
    title: 'Take vitamins',
    dueTime: '8:00 AM',
    assigneeId: 'm1',
    assigneeName: 'Maya',
    assigneeRole: 'member',
    completed: true,
    pingCount: 0,
    createdAt: 1,
  },
  {
    id: 't2',
    listId: 'l1',
    title: 'Pay bill',
    dueTime: '5:00 PM',
    assigneeId: 'm2',
    assigneeName: 'Leo',
    assigneeRole: 'member',
    completed: false,
    pingCount: 1,
    createdAt: 2,
  },
];

test('filterTasks and computeTaskStats calculate accurately', () => {
  assert.equal(filterTasks(sampleTasks, 'all').length, 2);
  assert.equal(filterTasks(sampleTasks, 'todo').map((t) => t.id).join(','), 't2');
  assert.equal(filterTasks(sampleTasks, 'done').map((t) => t.id).join(','), 't1');
  assert.deepEqual(computeTaskStats(sampleTasks), {
    total: 2,
    completed: 1,
    remaining: 1,
  });
});
