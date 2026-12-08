// Both the tutorial and real clients change the same reading view. Only execute()
// reaches onCall; preview controls never produce a live receipt.
export function createReadingTools(onCall) {
  return [
    ['set_theme', 'theme', ['light', 'dark'], 'Change the reading view to a light or dark background.'],
    ['set_scale', 'size', ['standard', 'large'], 'Change the reading view text size.'],
    ['set_column', 'width', ['wide', 'narrow'], 'Change the reading view column width.'],
  ].map(([name, key, values, description]) => ({
    name,
    description: description + ' Changes the view only in this tab.',
    inputSchema: {
      type: 'object', properties: { [key]: { type: 'string', enum: values } },
      required: [key], additionalProperties: false,
    },
    annotations: { readOnlyHint: false, consequentialHint: false },
    execute: async (input, { signal } = {}) => {
      signal?.throwIfAborted();
      if (!input || typeof input !== 'object' || Array.isArray(input)
        || Object.keys(input).length !== 1 || !values.includes(input[key])) {
        throw new TypeError(`${name} requires ${key}: ${values.join(' or ')}.`);
      }
      return { ok: true, ...onCall(name, input[key]) };
    },
  }));
}

export async function registerReadingTools(context, tools) {
  const status = { available: typeof context?.registerTool === 'function', registered: [], error: '' };
  if (!status.available) return status;
  try {
    for (const tool of tools) {
      await context.registerTool(tool);
      status.registered.push(tool.name);
    }
  } catch (error) {
    status.error = String(error?.message || error);
    // Keep the successfully registered subset truthful; reload is the retry path.
  }
  return status;
}
