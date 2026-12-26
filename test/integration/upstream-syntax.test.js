const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("Fortran upstream syntax regressions", () => {
  let editor;

  beforeEach(async () => {
    await lumine.packages.activatePackage("language-fortran");
    editor = await lumine.workspace.open("constructs.f90");
  });

  afterEach(() => editor?.destroy());

  async function parse(text) {
    editor.setText(text);
    assert.equal(await editor.whenGrammarSettled(), true);
    const root = editor.getSyntaxNodeAtBufferPosition([0, 0], (node) => !node.parent);
    assert.equal(root.hasError, false);
    return root;
  }

  it("parses non_recursive procedures", async () => {
    const root = await parse("non_recursive subroutine foo()\nend subroutine foo\n");
    assert.equal(root.namedChildren.filter((node) => node.type === "subroutine").length, 1);
    assert.equal(root.descendantsOfType("procedure_qualifier")[0].text, "non_recursive");
  });

  it("supports derived types in array constructors and scopes end-type names", async () => {
    await parse(
      [
        "program sample",
        "  type :: item",
        "    integer :: value",
        "  end type item",
        "  type(item) :: values(1)",
        "  values = [item :: item(1)]",
        "end program sample",
        "",
      ].join("\n"),
    );
    const column = editor.lineTextForBufferRow(3).indexOf("item");
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([3, column])
        .getScopesArray()
        .includes("support.type.fortran"),
    );
  });

  it("continues lexical tokens across a line and a comment", async () => {
    await parse(
      "program sample\n  x = .&\n    ! comment\n    &5\n  x = 4.5d-&\n    ! comment\n    &2\nend program sample\n",
    );
  });

  it("preserves string content and continuation boundaries", async () => {
    const root = await parse(
      "program sample\n  character(len=30) :: text\n" +
        "  text = '  a&!b'\n  text = \"left&\n    & right\"\nend program sample\n",
    );
    const contents = root.descendantsOfType("string_content").map((node) => node.text);
    assert.ok(contents.includes("  a&!b"));
    assert.ok(contents.includes("left"));
    assert.ok(contents.includes(" right"));
    assert.equal(root.descendantsOfType("string_literal").length, 2);
  });

  it("parses negative format scale factors and named block labels", async () => {
    const root = await parse(
      "program sample\n  outer: block\n    print 100, 1.0\n100 format(-1p,e10.3)\n  end block outer\nend program sample\n",
    );
    assert.deepEqual(
      root.descendantsOfType("block_label").map((node) => node.text),
      ["outer", "outer"],
    );
    assert.ok(
      root
        .descendantsOfType("edit_descriptor")
        .map((node) => node.text)
        .includes("-1p"),
    );
  });

  it("scopes DATA, ELSE IF THEN and loop-label references", async () => {
    await parse(
      "program sample\n  integer :: value\n  data value /1/\n  outer: do\n" +
        "    if (value == 1) then\n      cycle outer\n    else if (value == 2) then\n" +
        "      exit outer\n    end if\n  end do outer\nend program sample\n",
    );
    for (const [row, text, scope] of [
      [2, "data", "keyword.control.fortran"],
      [6, "then", "keyword.control.fortran"],
      [5, "outer", "entity.other.attribute-name.fortran"],
    ]) {
      assert.ok(
        editor
          .scopeDescriptorForBufferPosition([row, editor.lineTextForBufferRow(row).indexOf(text)])
          .getScopesArray()
          .includes(scope),
      );
    }
  });
});
