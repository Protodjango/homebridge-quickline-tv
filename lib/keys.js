'use strict';

// Android KeyEvent-Codes (https://developer.android.com/reference/android/view/KeyEvent)
const KEY = {
  HOME: 3,
  BACK: 4,
  DIGIT_0: 7, // 7..16 = Ziffern 0..9
  DIGIT_1: 8,
  DIGIT_2: 9,
  DIGIT_3: 10,
  DIGIT_4: 11,
  DIGIT_5: 12,
  DIGIT_6: 13,
  DIGIT_7: 14,
  DIGIT_8: 15,
  DIGIT_9: 16,
  DPAD_UP: 19,
  DPAD_DOWN: 20,
  DPAD_LEFT: 21,
  DPAD_RIGHT: 22,
  DPAD_CENTER: 23,
  VOLUME_UP: 24,
  VOLUME_DOWN: 25,
  POWER: 26,
  MENU: 82,
  ESCAPE: 111,
  MEDIA_PLAY_PAUSE: 85,
  MEDIA_NEXT: 87,
  MEDIA_PREVIOUS: 88,
  MEDIA_REWIND: 89,
  MEDIA_FAST_FORWARD: 90,
  VOLUME_MUTE: 164,
  INFO: 165,
  CHANNEL_UP: 166,
  CHANNEL_DOWN: 167,
  TV: 170,
  GUIDE: 172,
  SETTINGS: 176,
  LAST_CHANNEL: 229,
  TV_INPUT: 178,
  DVR: 173,
  LIVE_TV: 170,
};

/** Wandelt "KEYCODE_HOME", "HOME" oder 3 in einen numerischen Keycode um. */
function resolveKey(value) {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return undefined;
  const name = value.trim().toUpperCase().replace(/^KEYCODE_/, '');
  if (/^\d+$/.test(name)) return Number(name);
  return KEY[name];
}

module.exports = { KEY, resolveKey };
