#!/usr/bin/env node
// Checks that every internal href/src in the HTML pages points to an existing file/anchor.
// Used in CI (via npm test). Exit code 1 on problems.
import { checkInternal } from './lib/html-refs.mjs';

const { problems, checked } = checkInternal();
if (problems.length) {
    console.error(`${problems.length} defekte interne Referenz(en):\n` + problems.map(p => ' - ' + p).join('\n'));
    process.exit(1);
}
console.log(`OK: ${checked.length} interne Referenzen geprüft.`);
