import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canCopy, isOwnThumb } from './connector/socialThumbs.js';

test('only the networks’ own image servers are opened', () => {
  for (const u of ['https://scontent-lhr11-1.cdninstagram.com/v/a.jpg?oe=1', 'https://scontent.xx.fbcdn.net/a.jpg', 'https://media.licdn.com/a', 'https://i.ytimg.com/vi/x/hq.jpg', 'https://static.metricool.com/tkvideocovers/a.jpeg', 'https://metricool-download.s3.eu-west-1.amazonaws.com/a.jpg', 'https://p16-sign.tiktokcdn-us.com/a']) assert.equal(canCopy(u), true, u);
  for (const u of ['http://i.ytimg.com/a.jpg', 'https://otro.s3.eu-west-1.amazonaws.com/a', 'https://evilcdninstagram.com/a', 'https://cdninstagram.com.evil.co/a', 'https://169.254.169.254/x', 'https://x@localhost/a', 'https://i.ytimg.com:8443/a', '', null, 'no']) assert.equal(canCopy(u), false, String(u));
});

test('a copy is recognized and never copied again', () => {
  const own = 'https://firebasestorage.googleapis.com/v0/b/braindy-app-files/o/brands%2Fx%2Fsocial-thumbs%2Finstagram%2F1.webp?alt=media&token=t';
  assert.equal(isOwnThumb(own), true);
  assert.equal(canCopy(own), false);
  assert.equal(isOwnThumb('https://i.ytimg.com/a.jpg'), false);
});
