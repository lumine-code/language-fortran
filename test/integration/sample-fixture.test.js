const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

// The fixture beside this file is a plain sample of the language — the file to
// open when you want to look at the highlighting rather than assert on it. This
// spec is only what stops the sample quietly rotting: the grammar still claims
// it, it still parses, and the scopes that took real work to get right are
// still there.

describe("Fortran sample fixture", () => {
  let editor;

  beforeEach(async () => {
    await lumine.packages.activatePackage("language-fortran");
    editor = await lumine.workspace.open(path.join(__dirname, "../../spec/fixtures", "sample.f90"));
    await editor.getBuffer().getLanguageMode().ready;
  });

  function scopesAt(text, offset = 0) {
    const lines = editor.getBuffer().getLines();
    const row = lines.findIndex((line) => line.includes(text));
    assert.ok(row > -1);
    const column = lines[row].indexOf(text) + offset;
    return editor.scopeDescriptorForBufferPosition([row, column]).getScopesArray();
  }

  it("parses without error", async () => {
    assert.equal(editor.getGrammar().scopeName, "source.fortran");
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
  });

  it("scopes the punctuation this port had to split by hand", () => {
    // Upstream captured all of these as one Neovim `@punctuation.*` name.
    assert.ok(scopesAt("self%width", 4).includes("keyword.operator.accessor.fortran"));
    assert.ok(
      scopesAt("totals = [ (real", 9).includes(
        "punctuation.definition.array.begin.bracket.square.fortran",
      ),
    );
    assert.ok(
      scopesAt("integer, parameter :: dp", 7).includes("punctuation.separator.comma.fortran"),
    );
    assert.ok(
      scopesAt("integer, parameter :: dp", 19).includes(
        "punctuation.separator.declaration.fortran",
      ),
    );
  });

  it("scopes the line continuation", () => {
    assert.ok(
      scopesAt("floor%width, &", 13).includes("punctuation.separator.continuation.fortran"),
    );
  });

  it("scopes strings without claiming a quoting style the node cannot tell apart", () => {
    // A single `string_literal` node covers both `'…'` and `"…"`.
    assert.ok(scopesAt("'Fortran sample'", 1).includes("string.quoted.fortran"));
  });

  it("scopes comments, types and functions", () => {
    assert.ok(scopesAt("! A Fortran sample", 0).includes("comment.line.exclamation.fortran"));
    assert.ok(scopesAt("real(dp) :: a", 0).includes("support.type.builtin.fortran"));
    assert.ok(scopesAt("function rectangle_area", 9).includes("entity.name.function.fortran"));
  });
});
