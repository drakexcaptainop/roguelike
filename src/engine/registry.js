export function registry(name, definitions, validate = () => {}) {
  const entries = new Map();
  for (const definition of definitions) {
    if (!/^[a-z][a-z0-9-]*$/.test(definition.id ?? '')) throw new Error(name + ' needs a valid id');
    if (entries.has(definition.id)) throw new Error('Duplicate ' + name + ': ' + definition.id);
    validate(definition);
    entries.set(definition.id, Object.freeze(definition));
  }
  return Object.freeze({
    list: Object.freeze([...entries.values()]),
    has: id => entries.has(id),
    get(id) {
      if (!entries.has(id)) throw new Error('Unknown ' + name + ': ' + id);
      return entries.get(id);
    }
  });
}
