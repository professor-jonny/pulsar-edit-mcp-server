'use strict';
// XW25: '**/' in a glob also matches no folder at all (2026-12-24).
// Run from the package root:   node test/glob-regex.test.js

let pass = 0, fail = 0;
const { globToRegex } = require('../lib/string-utils');
function check(label, glob, file, want) {
  const got = globToRegex(glob).test(file);
  if (got === want) pass++; else fail++;
  console.log((got === want ? 'PASS ' : 'FAIL ') + label);
}

check('1 lib/**/*.js matches a file directly in lib', 'lib/**/*.js', 'C:/p/lib/a.js', true);
check('2 lib/**/*.js matches one folder down',        'lib/**/*.js', 'C:/p/lib/x/a.js', true);
check('3 lib/**/*.js matches two folders down',       'lib/**/*.js', 'C:/p/lib/x/y/a.js', true);
check('4 lib/**/*.js does not match another folder',  'lib/**/*.js', 'C:/p/test/a.js', false);
check('5 lib/**/*.js does not match lib2',            'lib/**/*.js', 'C:/p/lib2/a.js', false);
check('6 a/**/b/*.c matches a/b',                     'a/**/b/*.c',  'C:/p/a/b/m.c', true);
check('7 braces and ** together',                     '{lib,test}/**/*.js', 'C:/p/test/a.js', true);
check('8 a leading **/ matches any depth',            '**/*.js',     'C:/p/a.js', true);
check('9 a single * stays inside one folder',         'lib/*.js',    'C:/p/lib/x/a.js', false);
check('10 a trailing ** matches everything below',    'lib/**',      'C:/p/lib/x/a.js', true);

check('11 a leading **/ starts at a folder boundary', '**/foo.js', 'C:/p/barfoo.js', false);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exitCode = fail ? 1 : 0;
