const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const CASES = require("../../spec/fixtures/upstream-empty-parameters.json");

describe("Fortran upstream empty parameter lists", () => {
  let editor;

  beforeEach(async () => {
    await lumine.packages.activatePackage("language-fortran");
    editor = await lumine.workspace.open();
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.fortran"));
  });

  afterEach(() => editor?.destroy());

  const rootNode = () => editor.getSyntaxNodeAtBufferPosition([0, 0], (node) => !node.parent);

  function check(test) {
    const root = rootNode();
    assert.equal(root.hasError, false);
    assert.equal(root.descendantsOfType("parameters").length, test.parametersCount);
    for (const expected of test.statements) {
      const statement = root
        .descendantsOfType(expected.type)
        .find((node) => node.childForFieldName("name")?.text === expected.name);
      assert.notEqual(statement, undefined, expected.name);
      const parameters = statement?.childForFieldName("parameters");
      if (expected.parameters === null) {
        assert.equal(parameters, null);
      } else {
        assert.equal(parameters?.type, "parameters");
        assert.equal(parameters?.text, expected.parameters.text);
        assert.deepEqual(
          parameters?.namedChildren.map((node) => node.text),
          expected.parameters.names,
        );
      }
    }
  }

  for (const test of CASES) {
    it(test.name + " through incremental edits and undo", async () => {
      editor.setText(test.text);
      assert.equal(await editor.whenGrammarSettled(), true);
      check(test);
      editor.getBuffer().clearUndoStack();
      editor.getBuffer().append("program upstream_tail\nend program upstream_tail\n");
      assert.equal(await editor.whenGrammarSettled(), true);
      check(test);
      editor.undo();
      assert.equal(await editor.whenGrammarSettled(), true);
      assert.equal(editor.getText(), test.text);
      check(test);
    });
  }
});
