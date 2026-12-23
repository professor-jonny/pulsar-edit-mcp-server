'use strict';
// 2026-12-23: the parser path never worked - Pulsar's captures() wrapper throws
// when called without an options argument, and the catch returned [].
// Run from the package root:   node test/tree-sitter-symbols.parser-path.test.js

const { getSymbols, getSymbolsFromEditor } = require('../lib/tree-sitter-symbols');

let pass = 0, fail = 0;
function ok(label, cond, detail) {
  if (cond) pass++; else fail++;
  console.log((cond ? 'PASS ' : 'FAIL ') + label);
  if (!cond && detail !== undefined) console.log('      ' + detail);
}

let nextId = 1;
const node = (type, start, end, parent) => ({ id: nextId++, type, startPosition: { row: start }, endPosition: { row: end }, parent });

// Behaves like Pulsar's wrapped Query: no second argument is a TypeError.
function editorFor(src, captures, path) {
  const root = captures.root;
  const tagsQuery = { captures: (_n, options) => { if ('row' in options) return []; return captures.list; } };
  return {
    getText: () => src,
    getPath: () => path,
    getBuffer: () => ({ getLanguageMode: () => ({ rootLanguageLayer: { tree: { rootNode: root }, tagsQuery } }) }),
  };
}
// One C-style capture pair: the query tags the declarator, the name sits inside it.
function tagged(list, name, declarator) {
  const id = node('identifier', declarator.startPosition.row, declarator.startPosition.row, declarator);
  id.text = name;
  list.push({ name: 'definition.function', node: declarator }, { name: 'name', node: id });
}

// C: first-line function, split return type, pointer return, prototype.
const cSrc = ['int first(void) {', '  return 0;', '}', 'static int', 'compute(void)', '{', '  return 1;', '}',
  'char *', 'name_of(int i)', '{', '  return 0;', '}', 'int proto(void);'].join('\n');
const root = node('translation_unit', 0, 13, null);
const list = [];
const d1 = node('function_definition', 0, 2, root);
tagged(list, 'first', node('function_declarator', 0, 0, d1));
const d2 = node('function_definition', 3, 7, root);
tagged(list, 'compute', node('function_declarator', 4, 4, d2));
const d3 = node('function_definition', 8, 12, root);
tagged(list, 'name_of', node('function_declarator', 9, 9, node('pointer_declarator', 9, 9, d3)));
tagged(list, 'proto', node('function_declarator', 13, 13, node('declaration', 13, 13, root)));

const cEd = editorFor(cSrc, { root, list }, 'x.c');
const got = getSymbolsFromEditor(cEd);
const by = (n) => got.find(s => s.name === n) || {};
ok('1 the query is read at all', got.length > 0, JSON.stringify(got));
ok('2 a function on row 0 ends at its own brace, not the end of the file', by('first').startRow === 0 && by('first').endRow === 2, JSON.stringify(by('first')));
ok('3 split return type: starts at the type line, covers the body', by('compute').startRow === 3 && by('compute').endRow === 7, JSON.stringify(by('compute')));
ok('4 the signature names the function', /compute\(void\)/.test(by('compute').sig || ''), by('compute').sig);
ok('5 pointer return type', by('name_of').startRow === 8 && by('name_of').endRow === 12, JSON.stringify(by('name_of')));
ok('6 a prototype is not a function', !by('proto').name);

// Names only the text fallback knows (registerTool) must survive the parser results.
const jsSrc = ['function plain() {', '}', 'server.registerTool("my-tool", {}, async () => {', '});'].join('\n');
const jsRoot = node('program', 0, 3, null);
const jsList = [];
const fn = node('function_declaration', 0, 1, jsRoot);
const id = node('identifier', 0, 0, fn); id.text = 'plain';
jsList.push({ name: 'definition.function', node: fn }, { name: 'name', node: id });
const merged = getSymbols(editorFor(jsSrc, { root: jsRoot, list: jsList }, 'x.js'), null, 'x.js');
ok('7 parser and fallback-only names are merged, once each', merged.map(s => s.name).join() === 'plain,my-tool', merged.map(s => s.name).join());

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;
