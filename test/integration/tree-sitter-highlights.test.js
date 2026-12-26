const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { Point } = require("lumine");

const HIGHLIGHTS_PATH = path.join(__dirname, "../..", "grammars", "fortran-highlights.scm");

describe("Fortran Tree-sitter highlights", () => {
  let editor;

  beforeEach(async () => {
    await lumine.packages.activatePackage("language-fortran");
  });

  afterEach(() => editor?.destroy());

  async function setUp(text) {
    editor = await lumine.workspace.open("parameters.f90");
    editor.setText(text);
    await editor.getBuffer().languageMode.ready;
  }

  async function rawCaptures(startRow, endRow) {
    const queryCaptures = (await editor.getGrammar().getQuery("highlightsQuery")).captures(
      editor.languageMode.tree.rootNode,
      {
        startPosition: new Point(startRow, 0),
        endPosition: new Point(endRow, 0),
      },
    );
    return queryCaptures;
  }

  it("keeps a large parameter list leaf-rooted and tile captures local", async () => {
    const lines = ["subroutine generated("];
    for (let index = 0; index < 6000; index++) {
      lines.push(`  parameter_${index}${index < 5999 ? "," : ""}`);
    }
    lines.push(")", "end subroutine generated");
    await setUp(lines.join("\r\n"));

    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([1, 2])
        .getScopesArray()
        .includes("variable.parameter.fortran"),
    );

    const captures = await rawCaptures(3000, 3006);
    const parameters = captures.filter((capture) => capture.name === "variable.parameter.fortran");
    assert.ok(captures.length <= 20);
    assert.equal(parameters.length, 6);
    assert.equal(
      parameters.every(
        (capture) =>
          capture.node.startPosition.row >= 3000 && capture.node.startPosition.row < 3006,
      ),
      true,
    );

    const query = fs.readFileSync(HIGHLIGHTS_PATH, "utf8").replaceAll("\r\n", "\n");
    assert.ok(
      query.includes(
        "((identifier) @variable.parameter.fortran\n  (#is? test.childOfType parameters))",
      ),
    );
    assert.ok(!query.includes("(parameters\n  (identifier) @variable.parameter.fortran)"));
  });
});
