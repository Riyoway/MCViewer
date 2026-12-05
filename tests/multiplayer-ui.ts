import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {languages,type Catalog} from '../src/ui/Language.ts';

const markup = await readFile('src/ui/menus.html', 'utf8');
assert(markup.includes('id="home-multiplayer"'), 'missing home-multiplayer entry button');
assert(markup.includes('id="multiplayer-menu"'), 'missing multiplayer-menu screen');
assert(markup.includes('id="room-menu"'), 'missing room-menu screen');
assert(markup.indexOf('id="home-multiplayer"') > markup.indexOf('id="home-samples"'), 'home-multiplayer must follow home-samples');

// Room flow is wired, not stubbed: create/join enabled, code input +
// invalid-code slot, signal copy-paste, progress/cancel, room play.
for (const id of ['mp-world', 'create-room', 'join-room', 'room-code-input', 'room-error', 'room-code', 'room-steps', 'room-world', 'signal-offer', 'signal-answer', 'copy-offer', 'copy-answer', 'signal-connect', 'room-play', 'room-status', 'transfer-progress', 'room-back']) {
  assert(markup.includes(`id="${id}"`), `missing room UI: ${id}`);
}
assert(!markup.includes('id="create-room" disabled'), 'create-room must be enabled');
assert(!markup.includes('id="join-room" disabled'), 'join-room must be enabled');
assert(markup.indexOf('id="mp-world"') < markup.indexOf('id="room-code-input"'), 'world picker must precede room code');
assert.match(markup,/<button id="mp-world"[^>]+aria-controls="mp-world-menu"/, 'world picker opens a viewer menu');
assert.match(markup,/<div id="mp-world-list" class="world-list" role="listbox"/, 'multiplayer reuses the world list layout');
assert(markup.includes('<p id="room-code"'), 'room code must stay Minecraft-styled text (no native fields)');
assert(/room-menu"[^]*<h1>Room code<\/h1><div class="import-fields">/.test(markup), 'room fields must sit in the centered column below the title');
assert(markup.includes('Tap the code to copy it'), 'room must hint that tapping the code copies it');
assert(/multiplayer-menu"[^]*<h1>Multiplayer<\/h1><div class="import-fields">/.test(markup), 'multiplayer fields must sit below the title (H1 overlay eats clicks)');
const native = await readFile('src/ui/NativeOptions.ts', 'utf8');
assert(native.includes("field.id==='manual-connection'"), 'the room form keeps its native checkbox');

const main = await readFile('src/main.ts', 'utf8');
assert(main.includes('openMultiplayer'), 'missing openMultiplayer接点');
assert(main.includes("menu('multiplayer-menu')"), 'multiplayer-menu unreachable from menu()');
assert(main.includes("mp-world"), 'create flow must read the multiplayer world picker');
assert(main.includes("room-code').onclick"), 'tapping the room code must copy it');

for (const [code] of languages) {
  const data: Catalog = JSON.parse(await readFile(`public/menu/locales/${code}.json`, 'utf8'));
  for (const key of ['Multiplayer', 'Create', 'Join', 'Room code', 'Tap the code to copy it', 'Send the code and Offer, then paste their Answer and Connect.', 'Paste the host Offer, Connect, then send back your Answer.', 'Send your Answer back and wait for World ready.', 'Invalid room code', 'Paste the host offer first.', 'That is not the host Offer. Copy the full text from the host screen.', 'That is not the guest Answer. Copy the full text from the guest screen.', 'Could not reach the host. Ask for a fresh code and keep the host screen open.', 'Offer', 'Answer', 'Copy Offer', 'Copy Answer', 'Copied', 'Connect', 'Waiting for connection...', 'Receiving world...', 'World ready']) {
    assert(data.ui[key]?.trim(), `${code}: missing ${key}`);
  }
}
console.log('Multiplayer entry UI: buttons, screens and locale keys passed.');
