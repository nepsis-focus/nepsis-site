import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [community, focusRooms, practicePage] = await Promise.all([
  read("community.html"),
  read("focus-rooms.html"),
  read("practice.html")
]);

test("Community lives on Discord, not in an in-site chat", () => {
  assert.match(community, /https:\/\/discord\.gg\/[A-Za-z0-9]+/);
  assert.doesNotMatch(community, /chatForm|communityGate|friendsSection/);
  assert.doesNotMatch(community, /community-1\.js/);
});

test("Old Focus Rooms links land on the Discord page", () => {
  assert.match(focusRooms, /url=community\.html/);
  assert.doesNotMatch(focusRooms, /data-room-card/);
  assert.match(practicePage, /href="community"/);
  assert.doesNotMatch(practicePage, /href="focus-rooms"/);
});
