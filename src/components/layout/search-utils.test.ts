import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  groupSearchResults,
  normalizeSearch,
  safeSearchHref,
  validSearchBookmark,
  searchStorageKey,
  scoreSearchPage,
  oneSearchEdit,
} from "./search-utils";
describe("Search interaction contracts", () => {
  it("uses the same order for grouped results and arrow-key selection", () => {
    const list = [
      { id: "a", group: "Clients" },
      { id: "b", group: "People" },
      { id: "c", group: "Clients" },
      { id: "a", group: "Recent" },
    ];
    assert.deepEqual(
      groupSearchResults(list).map((item) => item.id),
      ["a", "c", "b"],
    );
  });
  it("normalizes pasted whitespace and fullwidth input while keeping Hindi intact", () => {
    assert.equal(normalizeSearch("  Ａcme\n\t Foods  "), "Acme Foods");
    assert.equal(normalizeSearch("  नमस्ते  भारत "), "नमस्ते भारत");
  });
  it("ranks complete queries instead of unrelated matches on a single word", () => {
    const page = {
      title: "Create Campaign",
      subtitle: "Plan social content",
      group: "Commands",
    };
    assert.equal(scoreSearchPage("create invoice", page), 0);
    assert.equal(scoreSearchPage("create campaign", page), 600);
    assert.equal(scoreSearchPage("campagin", page), 180);
    assert.equal(oneSearchEdit("dashborad", "dashboard"), true);
  });
  it("refuses cross-origin, executable and malformed history destinations", () => {
    for (const href of [
      "javascript:alert(1)",
      "//evil.test/admin",
      "https://evil.test/admin",
      "/super-admin/users",
      "/admin\\evil",
      "/admin\n/users",
    ])
      assert.equal(safeSearchHref(href, "/admin"), false, href);
    assert.equal(safeSearchHref("/admin/crm/leads?id=123", "/admin"), true);
    assert.equal(validSearchBookmark({ id: "x", title: "X" }, "/admin"), false);
    assert.equal(
      validSearchBookmark(
        {
          id: "x",
          kind: "client",
          title: "X",
          subtitle: "Y",
          group: "Clients",
          href: "/admin/clients",
          preview: [null],
        },
        "/admin",
      ),
      false,
    );
  });
  it("separates history by account and workspace", () => {
    assert.notEqual(
      searchStorageKey("recent", "a"),
      searchStorageKey("recent", "b"),
    );
    assert.notEqual(
      searchStorageKey("recent", "a", "c1"),
      searchStorageKey("recent", "a", "c2"),
    );
    assert.equal(
      safeSearchHref("https://workspace.invalid/admin", "/admin"),
      false,
    );
  });
});
