import { expect, test } from "bun:test";

const load = async (language) => {
  Object.defineProperty(globalThis, "navigator", { value: { language }, configurable: true });
  await import(`../extension/strings.js?${language}`);
  return globalThis.kikigakiStrings;
};
const shape = (strings) => Object.entries(strings).map(([key, value]) => [key, typeof value === "object" ? shape(value) : typeof value]).sort();

test("both languages have the same texts", async () => {
  expect(shape(await load("es-ES"))).toEqual(shape(await load("en-US")));
});

test("Spanish in any variant, English for everything else", async () => {
  expect((await load("es-MX")).copy).toBe("Copiar");
  expect((await load("en-GB")).copy).toBe("Copy");
  expect((await load("fr-FR")).copy).toBe("Copy");
});
