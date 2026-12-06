export function parseTapResult(output) {
 const assertions = [...output.matchAll(/(?:^|\n)\s*(?:not )?ok \d+/g)].length;
 const failed = /not ok \d|Looks like you failed|Looks like you planned/.test(output);
 return { assertions, passed: assertions > 0 && !failed };
}
