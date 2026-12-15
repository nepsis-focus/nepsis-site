import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [community, focusRooms, dock, navigation, serviceWorker, practicePage] = await Promise.all([
  read("community.html"),
  read("focus-rooms.html"),
  read("assets/js/site-dock.js"),
  read("assets/js/site-navigation.js"),
  read("sw.js"),
  read("practice.html")
]);

test("Community lives on Discord, not in an in-site chat", () => {
  assert.match(community, /https:\/\/discord\.gg\/[A-Za-z0-9]+/);
  assert.match(community, /dc-join/);
  assert.doesNotMatch(community, /chatForm|communityGate|friendsSection/);
  assert.doesNotMatch(community, /community-1\.js/);
});

test("Old Focus Rooms links land on the Discord page", () => {
  assert.match(focusRooms, /url=community\.html/);
  assert.doesNotMatch(focusRooms, /data-room-card/);
  assert.doesNotMatch(dock, /focus-rooms\.html/);
  assert.doesNotMatch(navigation, /focus-rooms\.html/);
  assert.match(dock, /href: "community\.html"/);
  assert.match(practicePage, /href="community\.html"/);
  assert.doesNotMatch(practicePage, /href="focus-rooms\.html"/);
});

test("Discord is discoverable and the new pages are cached", () => {
  assert.match(navigation, /discord\.gg/);
  assert.match(serviceWorker, /nepsis-v105/);
  assert.match(serviceWorker, /asset\('community\.html'\)/);
  assert.match(serviceWorker, /asset\('focus-rooms\.html'\)/);
  assert.doesNotMatch(serviceWorker, /pages\/focus-rooms\.(js|css)/);
});
