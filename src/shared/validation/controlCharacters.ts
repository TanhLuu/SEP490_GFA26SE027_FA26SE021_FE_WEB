export const hasControlCharacters = (value: string) =>
  [...value].some(
    (c) => c.charCodeAt(0) < 32 || (c.charCodeAt(0) >= 127 && c.charCodeAt(0) <= 159),
  );
