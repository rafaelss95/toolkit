import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const IMPORT_NAME_PREFIX = '#';
const TYPESCRIPT_EXTENSION = '.ts';

function hideExperimentalWarning() {
  const emitWarning = process.emitWarning.bind(process);
  process.emitWarning = () => {};
  stripTypeScriptTypes('');
  process.emitWarning = emitWarning;
}

hideExperimentalWarning();
process.setSourceMapsEnabled(true);
registerHooks({
  load(address, context, nextLoad) {
    if (!address.endsWith(TYPESCRIPT_EXTENSION)) {
      return nextLoad(address, context);
    }
    const source = stripTypeScriptTypes(readFileSync(fileURLToPath(address), 'utf8'), {
      mode: 'transform',
      sourceMap: true,
      sourceUrl: address,
    });
    return { format: 'module', shortCircuit: true, source };
  },

  resolve(specifier, context, nextResolve) {
    const isShort = specifier.startsWith(IMPORT_NAME_PREFIX) && extname(specifier).length === 0;
    return nextResolve(isShort ? `${specifier}${TYPESCRIPT_EXTENSION}` : specifier, context);
  },
});
