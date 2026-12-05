import { expect, test } from "vitest";
import { ENGINE_VERSION } from "../src/index";

test("engine exports version", () => {
  expect(ENGINE_VERSION).toBe("0.1.0");
});
